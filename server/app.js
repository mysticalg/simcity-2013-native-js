import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname, dirname } from "node:path";
import { RegionStore } from "./store.js";
import { City } from "../src/simulation.js";
import { WebSocketServer } from "ws";
import { HeightField, bootstrapRoads,indexAuthoredRoadCurves } from "../src/terrain.js";
import { encodeSnapshot } from "./snapshots.js";
import {readCitySaveBody,validateCitySave} from './city-save-body.js';
import {loadNativeCityMaps} from '../src/native-city-maps.js';
import {loadNativeCityRuntimeAssets} from '../src/native-city-runtime-assets.js';
import {createNativeCityRuntimeFactory} from '../src/native-city-runtime.js';

const root = fileURLToPath(new URL("../", import.meta.url));
const jsonFile = async (path) =>
  JSON.parse(await readFile(resolve(root, path), "utf8"));
const point = (p) =>
  p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  Math.abs(p.x) <= 1024 &&
  Math.abs(p.y) <= 1024;
export async function createRegionServer({
  database = ":memory:",
  origin,
  secure = false,
  cookiePath = "/",
  syncIntervalMs = 10000,
  pagesOrigin = "https://mysticalg.github.io",
} = {}) {
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(cookiePath))
    throw Error("Invalid session cookie path");
  const release = await readFile(resolve(root, ".release-id"), "utf8").catch(
    () => "local",
  );
  const build = /^[0-9a-f]{40}$/.test(release.trim())
    ? release.trim()
    : "local";
  const assetHashes = await jsonFile("assets/cache-manifest.json");
  const [catalog, rules, definitions, clock, unitControls] = await Promise.all(
    [
      "assets/catalog.json",
      "assets/rules/economy.json",
      "assets/regions/catalog.json",
      "assets/rules/clock.json",
      "assets/rules/unit-controls.json",
    ].map(jsonFile),
  );
  const roadTypes = await jsonFile("assets/roads/catalog.json");
  const trafficRules = await jsonFile("assets/roads/traffic-runtime.json");
  const drawingRules = await jsonFile("assets/roads/drawing-runtime.json");
  const [secondary,resources]=await Promise.all(['assets/rules/secondary-units.json','assets/rules/resource-init.json'].map(jsonFile));
  const nativeUnitDefinitions={secondary,resources};
  const nativeRegionalDefinitions=await jsonFile('assets/rules/regional-population.json');
  const [globalDeclarations,globalSelection]=await Promise.all(['assets/rules/global-bins.json','assets/rules/city-global-resources.json'].map(jsonFile));
  const nativeGlobalDefinitions={declarations:globalDeclarations,selected:globalSelection};
  const [nativeMapDefinitions,nativeTrafficAssets]=await Promise.all([jsonFile('assets/rules/residential-maps.json'),loadNativeCityRuntimeAssets(jsonFile)]);
  const nativeTrafficFactory=createNativeCityRuntimeFactory({assets:nativeTrafficAssets});
  const store = new RegionStore(database),
    layouts = new Map(),
    regionTemplates = new Map();
  await Promise.all(
    definitions.map(async (definition) => {
      const base = `assets/regions/${definition.folder}/`,
        region = await jsonFile(base + "region.json");
      if (region.template !== definition.template)
        throw Error("Original region template mismatch");
      await Promise.all(
        region.sites.map(async (site) => {
          const [data, paths,initialGlobals,nativeMapOwner] = await Promise.all([
            readFile(resolve(root, base + site.terrain.file)),
            jsonFile(base + site.paths),
            jsonFile(base + site.initialGlobals),
            loadNativeCityMaps(nativeMapDefinitions,`${region.template}:${site.uid}`,async file=>{const buffer=await readFile(resolve(root,'assets',file));return buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);}),
          ]);
          layouts.set(`${definition.template}:${site.uid}`, {
            terrain: new HeightField(
              data.buffer.slice(
                data.byteOffset,
                data.byteOffset + data.byteLength,
              ),
              site.terrain,
              region,
            ),
            initialTicks: site.initialTicks,
            nativeGlobalBootstrap:{key:`${region.template}:${site.uid}`,snapshot:initialGlobals},
            nativeMapBootstrap:{key:nativeMapOwner.site.key,fields:nativeMapOwner.site.fields.map(field=>({resource:field.resource,sha256:field.sha256,values:nativeMapOwner.baselines.get(field.resource)}))},
            roads: bootstrapRoads(paths.curves),
            authoredRoadCurves:indexAuthoredRoadCurves(paths.curves),
          });
        }),
      );
      for (let i = 1; i <= definition.instances; i++) {
        const id = i === 1 ? definition.id : `${definition.id}-${i}`;
        regionTemplates.set(id, definition.template);
        store.seedRegion({
          ...region,
          id,
          name: i === 1 ? region.name : `${region.name} ${i}`,
        });
      }
    }),
  );
  const makeCity = (state, uid, regionId) => {
    const saved=typeof state==='string'?JSON.parse(state):state;
    const layout = layouts.get(`${regionTemplates.get(regionId)}:${uid}`);
    if (!layout) throw Error("Unknown original city layout");
    const city = new City(catalog, rules, {
      ...layout,
      clock,
      roadTypes,
      trafficRules,
      drawingRules,
      unitControls,
      nativeUnitDefinitions,
      nativeRegionalDefinitions,
      nativeGlobalDefinitions,
      nativeMapDefinitions,
      nativeGlobalFresh:!state,
      // Legacy command clients keep their prior replay. A native live-frame
      // checkpoint requires the exact same factory used by the browser.
      ...(saved?.nativeTraffic?{nativeTrafficFactory}:{}),
    });
    if (saved) city.restore(saved);
    return city;
  };
  const send = (res, status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  const guestSession = (req) =>
    store.session(
      req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1] ||
      req.headers.cookie
        ?.split(";")
        .map((v) => v.trim())
        .find((v) => v.startsWith("simcity_session="))
        ?.slice(16),
    );
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const notify = (event) => {
    for (const socket of sockets.clients)
      if (
        socket.readyState === 1 &&
        !socket.paused &&
        socket.bufferedAmount < 65536 &&
        (event.type !== "city_changed" ||
          (socket.watch?.region === event.region &&
            socket.watch?.uid === event.uid))
      ) {
        const { owner, ...message } = event;
        if (event.type === "region_changed")
          message.mine = owner === socket.guest;
        socket.send(JSON.stringify(message));
      }
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost"),
        path = url.pathname;
      const expected = origin || `http://${req.headers.host}`;
      if(path.startsWith('/api/')&&req.headers.origin===pagesOrigin){
        res.setHeader('Access-Control-Allow-Origin',pagesOrigin);
        res.setHeader('Vary','Origin');
        if(req.method==='OPTIONS'){
          res.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Content-Type, Content-Encoding, Authorization, X-SimCity-Region-Templates','Access-Control-Max-Age':'3600'});return res.end();
        }
      }
      if (!path.startsWith("/api/")) {
        if (req.method !== "GET" && req.method !== "HEAD")
          return send(res, 405, { error: "method" });
        const rel = decodeURIComponent(
          path === "/" ? "/region.html" : path,
        ).slice(1);
        if (
          !/^(index\.html|region\.html|connect\.html|style\.css|src\/|assets\/|vendor\/)/.test(
            rel,
          )
        )
          return send(res, 404, { error: "not_found" });
        const file = resolve(root, rel);
        if (!file.startsWith(root))
          return send(res, 404, { error: "not_found" });
        // Resolve traversal before applying the public-directory allowlist again.
        const normalized = file
          .slice(root.length)
          .replaceAll("\\", "/")
          .replace(/^\//, "");
        if (
          !/^(index\.html$|region\.html$|connect\.html$|style\.css$|src\/|assets\/|vendor\/)/.test(
            normalized,
          )
        )
          return send(res, 404, { error: "not_found" });
        let data = await readFile(file);
        if (extname(file) === ".html")
          data = Buffer.from(
            data.toString("utf8").replaceAll("__SIMCITY_BUILD__", build),
          );
        const type =
          {
            ".html": "text/html",
            ".js": "text/javascript",
            ".css": "text/css",
            ".json": "application/json",
            ".png": "image/png",
            ".ogg": "audio/ogg",
            ".wav": "audio/wav",
          }[extname(file)] || "application/octet-stream";
        res.writeHead(200, {
          "Content-Type": type,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control":
            (build !== "local" && url.searchParams.get("v") === build) ||
            url.searchParams.get("v") === assetHashes[rel.slice(7)]
              ? "public, max-age=31536000, immutable"
              : "no-store",
        });
        return res.end(req.method === "HEAD" ? undefined : data);
      }
      if (req.method !== "GET" && req.headers.origin !== expected && req.headers.origin !== pagesOrigin)
        return send(res, 403, { error: "origin" });
      let session = guestSession(req);
      if(path==='/api/pages-session'&&req.method==='POST'){
        if(req.headers.origin!==expected)return send(res,403,{error:'origin'});
        if(!session){session=store.createSession();res.setHeader('Set-Cookie',`simcity_session=${session.secret}; Path=${cookiePath}; HttpOnly; SameSite=Strict; Max-Age=2592000${secure?'; Secure':''}`);}
        const linked=store.linkedSession(session.guest);
        return send(res,200,{ok:true,token:linked.secret});
      }
      if (path === "/api/session" && req.method === "POST") {
        const pages=req.headers.origin===pagesOrigin;
        if(req.headers.authorization&&!session)return send(res,401,{error:'session_expired'});
        let issued;
        if (!session) {
          const created = store.createSession();
          issued=pages?created.secret:undefined;
          session = created;
          res.setHeader(
            "Set-Cookie",
            `simcity_session=${created.secret}; Path=${cookiePath}; HttpOnly; SameSite=Strict; Max-Age=2592000${secure ? "; Secure" : ""}`,
          );
        }
        return send(res, 200, { ok: true, identity:session.guest, displayName:store.displayName(session.guest),...(issued?{token:issued}:{}) });
      }
      if (!session) return send(res, 401, { error: "session_required" });
      if(path==='/api/profile'&&req.method==='POST'){
        let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>1024)return send(res,413,{error:'body_too_large'});}
        const profile=JSON.parse(data);return send(res,200,{ok:true,displayName:store.setDisplayName(session.guest,profile.displayName)});
      }
      if (path === "/api/regions" && req.method === "GET")
        return send(
          res,
          200,
          store
            .listRegions(session.guest)
            .filter(
              (region) =>
                req.headers["x-simcity-region-templates"] === "1" ||
                region.template === "CapeTrinity",
            ),
        );
      const match = path.match(
        /^\/api\/regions\/([a-z0-9-]+)\/cities\/(\d+)(?:\/(claim|commands|save|reset|permissions))?$/,
      );
      if (!match) return send(res, 404, { error: "not_found" });
      const [, regionId, uidString, action] = match,
        uid = Number(uidString);
      if (!action && req.method === "GET") {
        const site = store.city(regionId, uid);
        if (!site) return send(res, 404, { error: "not_found" });
        return send(res, 200, {
          uid,
          name: site.name,
          mine: site.owner === session.guest,
          editable:!!site.owner&&(site.owner===session.guest||!site.protected),
          protected:!!site.protected,
          creatorName:site.owner?store.displayName(site.owner):null,
          claimed: !!site.owner,
          revision: site.revision,
          ...encodeSnapshot(
            site.state ? JSON.parse(site.state) : null,
            url.searchParams.get("layout"),
          ),
        });
      }
      if (req.method !== "POST") return send(res, 405, { error: "method" });
      if (action === "claim") {
        const result = store.claim(
          regionId,
          uid,
          session.guest,
          makeCity(null, uid, regionId).serialize(),
        );
        if (result.ok) {
          notify({
            type: "region_changed",
            region: regionId,
            uid,
            claimed: true,
            owner: session.guest,
          });
        }
        return send(res, 200, result);
      }
      if(action==='save'){
        const checkpoint=await readCitySaveBody(req);
        if(!Number.isSafeInteger(checkpoint?.revision)||checkpoint.revision<0)throw Error('invalid_command');
        const result=store.edit(regionId,uid,session.guest,checkpoint.revision,checkpoint.id,state=>({
          state:validateCitySave(state,checkpoint.state,next=>makeCity(next,uid,regionId)),result:{ok:true},
        }));
        if(result.ok)notify({type:'city_changed',region:regionId,uid,revision:result.revision});
        return send(res,200,result);
      }
      if (!["commands","reset","permissions"].includes(action)) return send(res, 404, { error: "not_found" });
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 2097152)
          return send(res, 413, { error: "body_too_large" });
      }
      const command = JSON.parse(body);
      if(action==='permissions'){
        if(typeof command.protected!=='boolean'||!Number.isSafeInteger(command.revision)||command.revision<0)throw Error('invalid_command');
        const result=store.edit(regionId,uid,session.guest,command.revision,command.id,state=>{
          store.db.prepare('UPDATE sites SET protected=? WHERE region=? AND uid=?').run(Number(command.protected),regionId,uid);
          return {state,result:{ok:true,protected:command.protected}};
        },{ownerOnly:true});
        if(result.ok)notify({type:'city_changed',region:regionId,uid,revision:result.revision});
        return send(res,200,result);
      }
      if(action==='reset'){
        if(command?.confirm!==true||!Number.isSafeInteger(command.revision)||command.revision<0)throw Error('invalid_command');
        // Do not parse/restore the old save: this route must recover broken cities.
        const result=store.edit(regionId,uid,session.guest,command.revision,command.id,()=>({state:makeCity(null,uid,regionId).serialize(),result:{ok:true}}));
        if(result.ok)notify({type:'city_changed',region:regionId,uid,revision:result.revision});
        return send(res,200,result);
      }
      const result = store.edit(
        regionId,
        uid,
        session.guest,
        command.revision,
        command.id,
        (state) => {
          const city = makeCity(state, uid, regionId);
          if(command.maintenance!==undefined&&command.maintenance!==0&&command.maintenance!==1)throw Error('invalid_command');
          city.maintenancePolicy=command.maintenance===1?1:0;
          if(command.development!==undefined&&command.development!==1)throw Error("invalid_command");
          if(command.development===1)city.developmentPolicy=1;
          const actions =
            command.type === "batch" ? command.actions : [command];
          if (
            !Array.isArray(actions) ||
            !actions.length ||
            actions.length > 20000
          )
            throw Error("invalid_command");
          let result,
            totalTicks = 0;
          for (const command of actions) {
            if((command.autoDemolish!==undefined&&typeof command.autoDemolish!=="boolean")||(command.alignRoad!==undefined&&typeof command.alignRoad!=="boolean")||(command.varietyPolicy!==undefined&&command.varietyPolicy!==1))throw Error("invalid_command");
            switch (command.type) {
              case "ticks":
                if (
                  !Number.isInteger(command.value) ||
                  command.value < 1 ||
                  (totalTicks += command.value) > 1000000
                )
                  throw Error("invalid_command");
                for (let i = 0; i < command.value; i++) city.tick();
                result = { ok: true };
                break;
              case "road":
                if (!point(command.a) || !point(command.b))
                  throw Error("invalid_command");
                result = city.road(command.a, command.b, command.sourceEntry,command.autoDemolish===true);
                break;
              case "road-freeform":
                if(!Array.isArray(command.anchors)||command.anchors.length<2||command.anchors.length>1024||!command.anchors.every(point))throw Error("invalid_command");
                result=city.roadFreeform(command.anchors,command.sourceEntry,command.autoDemolish===true);
                break;
              case "road-circle":
                if(!point(command.a)||!point(command.b)||(command.constrain!==undefined&&typeof command.constrain!=="boolean")||(command.drawingPolicy!==undefined&&command.drawingPolicy!==1))throw Error("invalid_command");
                result=city.roadCircle(command.a,command.b,command.sourceEntry,command.autoDemolish===true,command.constrain!==false,command.drawingPolicy??0);
                break;
              case "road-rectangle":
                if(!point(command.a)||!point(command.b)||(command.square!==undefined&&typeof command.square!=="boolean"))throw Error("invalid_command");
                result=city.roadRectangle(command.a,command.b,command.sourceEntry,command.autoDemolish===true,command.square===true);
                break;
              case "road-change":
                if(!Number.isSafeInteger(command.roadId)||command.roadId<0||!['upgrade','downgrade'].includes(command.direction))throw Error('invalid_command');
                result=city.changeRoad(command.roadId,command.direction);
                break;
              case "road-arc":
                if(!point(command.a)||!point(command.handle)||!point(command.b))throw Error('invalid_command');
                result=city.roadArc(command.a,command.handle,command.b,command.sourceEntry,command.autoDemolish===true);
                break;
              case "zone-area":
                if(!point(command.a)||!point(command.b)||!["r","c","i"].includes(command.category))throw Error("invalid_command");
                result=city.zoneArea(command.a,command.b,command.category);
                break;
              case "plop":
                if (
                  !point(command.point) ||
                  !["r", "c", "i", "power", "water", "civic"].includes(
                    command.category,
                  ) ||
                  !Number.isFinite(command.rotation) ||
                  Math.abs(command.rotation) > Math.PI * 2 ||
                  (command.asset!==undefined&&(typeof command.asset!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{8}$/.test(command.asset)))
                )
                  throw Error("invalid_command");
                result = city.plop(
                  command.point,
                  command.category,
                  command.rotation,
                  command.asset,
                  command.autoDemolish===true,
                  command.alignRoad===true,
                  command.varietyPolicy===1?1:city.varietyPolicy,
                );
                break;
              case "toggle":
                if(!Number.isInteger(command.lotId)||command.lotId<1)throw Error("invalid_command");
                result=city.toggleUnit(command.lotId);
                break;
              case "bulldoze":
                if (!point(command.point)) throw Error("invalid_command");
                result = city.bulldoze(command.point);
                break;
              case "speed":
                if (![0, 1, 3, 10].includes(command.value))
                  throw Error("invalid_command");
                city.speed = command.value;
                result = { ok: true };
                break;
              case "tax":
                if (
                  !Number.isInteger(command.value) ||
                  command.value < 1 ||
                  command.value > 20
                )
                  throw Error("invalid_command");
                city.tax = command.value;
                city.recompute();
                result = { ok: true };
                break;
              default:
                throw Error("invalid_command");
            }
            if (!result?.ok && actions.length > 1)
              throw Error("invalid_command");
          }
          return { state: city.serialize(), result };
        },
      );
      if (result.revision !== undefined)
        notify({
          type: "city_changed",
          region: regionId,
          uid,
          revision: result.revision,
        });
      return send(res, 200, result);
    } catch (error) {
      if([400,413,415].includes(error.status))return send(res,error.status,{error:error.message});
      if (error.code === "ENOENT")
        return send(res, 404, { error: "not_found" });
      if (error instanceof SyntaxError || error.message === "invalid_command")
        return send(res, 400, { error: "invalid_command" });
      console.error("Region request failed:", error.message);
      return send(res, 500, { error: "server_error" });
    }
  });
  server.on("upgrade", (req, socket, head) => {
    if (
      req.url !== "/ws" ||
      req.headers.origin !== (origin || `http://${req.headers.host}`) ||
      !guestSession(req)
    )
      return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => {
      ws.sessionRequest = req;
      ws.guest = guestSession(req).guest;
      ws.alive = true;
      ws.on("pong", () => {
        ws.alive = true;
      });
      ws.watch = null;
      ws.on("message", (bytes) => {
        try {
          const message = JSON.parse(bytes);
          if (message.type !== "watch") return;
          ws.paused = !!message.paused;
          if (!message.region) {
            ws.watch = null;
            return;
          }
          if (store.city(message.region, Number(message.uid)))
            ws.watch = { region: message.region, uid: Number(message.uid) };
        } catch {
          ws.close(1008, "Invalid subscription");
        }
      });
      ws.send(JSON.stringify({ type: "connected", syncIntervalMs }));
    });
  });
  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.alive || !guestSession(socket.sessionRequest)) {
        socket.terminate();
        continue;
      }
      socket.alive = false;
      socket.ping();
    }
  }, 30000);
  heartbeat.unref();
  server.on("close", () => {
    clearInterval(heartbeat);
    sockets.close();
    store.close();
  });
  const close = async () => {
    for (const socket of sockets.clients) socket.terminate();
    await new Promise((resolve) => server.close(resolve));
  };
  return { server, store, close };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const database = process.env.SIMCITY_DATABASE || "work/region.sqlite";
  if (database !== ":memory:")
    await mkdir(dirname(resolve(database)), { recursive: true });
  const { server } = await createRegionServer({
    database,
    origin: process.env.SIMCITY_ORIGIN,
    secure: process.env.SIMCITY_SECURE === "1",
    cookiePath: process.env.SIMCITY_COOKIE_PATH || "/",
  });
  server.listen(Number(process.env.PORT || 8194), "127.0.0.1", () =>
    console.log("SimCity region server listening on loopback"),
  );
}
