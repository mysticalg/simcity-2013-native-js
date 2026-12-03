import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname, dirname } from "node:path";
import { RegionStore } from "./store.js";
import { City } from "../src/simulation.js";
import { WebSocketServer } from "ws";
import { HeightField, bootstrapRoads } from "../src/terrain.js";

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
} = {}) {
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(cookiePath))
    throw Error("Invalid session cookie path");
  const release=await readFile(resolve(root,'.release-id'),'utf8').catch(()=> 'local');
  const build=/^[0-9a-f]{40}$/.test(release.trim())?release.trim():'local';
  const [catalog, rules, region] = await Promise.all(
    [
      "assets/catalog.json",
      "assets/rules/economy.json",
      "assets/regions/cape-trinity/region.json",
    ].map(jsonFile),
  );
  const store = new RegionStore(database);
  const layouts = new Map(
    await Promise.all(
      region.sites.map(async (site) => {
        const base = "assets/regions/cape-trinity/";
        const [data, paths] = await Promise.all([
          readFile(resolve(root, base + site.terrain.file)),
          jsonFile(base + site.paths),
        ]);
        return [
          site.uid,
          {
            terrain: new HeightField(
              data.buffer.slice(
                data.byteOffset,
                data.byteOffset + data.byteLength,
              ),
              site.terrain,
              region,
            ),
            roads: bootstrapRoads(paths.curves),
          },
        ];
      }),
    ),
  );
  store.seedRegion({ ...region, sites: region.sites });
  const makeCity = (state, uid) => {
    const city = new City(catalog, rules, layouts.get(uid));
    if (state) city.restore(state);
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
      req.headers.cookie
        ?.split(";")
        .map((v) => v.trim())
        .find((v) => v.startsWith("simcity_session="))
        ?.slice(16),
    );
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const notify = (event) => {
    for (const socket of sockets.clients)
      if (socket.readyState === 1 && socket.bufferedAmount < 65536)
        socket.send(JSON.stringify(event));
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost"),
        path = url.pathname;
      if (!path.startsWith("/api/")) {
        if (req.method !== "GET" && req.method !== "HEAD")
          return send(res, 405, { error: "method" });
        const rel = decodeURIComponent(
          path === "/" ? "/region.html" : path,
        ).slice(1);
        if (
          !/^(index\.html|region\.html|style\.css|src\/|assets\/|vendor\/)/.test(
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
          !/^(index\.html$|region\.html$|style\.css$|src\/|assets\/|vendor\/)/.test(
            normalized,
          )
        )
          return send(res, 404, { error: "not_found" });
        let data = await readFile(file);
        if(extname(file)==='.html')data=Buffer.from(data.toString('utf8').replaceAll('__SIMCITY_BUILD__',build));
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
          "Cache-Control": "no-store",
        });
        return res.end(req.method === "HEAD" ? undefined : data);
      }
      const expected = origin || `http://${req.headers.host}`;
      if (req.method !== "GET" && req.headers.origin !== expected)
        return send(res, 403, { error: "origin" });
      let session = guestSession(req);
      if (path === "/api/session" && req.method === "POST") {
        if (!session) {
          const created = store.createSession();
          session = created;
          res.setHeader(
            "Set-Cookie",
            `simcity_session=${created.secret}; Path=${cookiePath}; HttpOnly; SameSite=Strict; Max-Age=2592000${secure ? "; Secure" : ""}`,
          );
        }
        return send(res, 200, { ok: true });
      }
      if (!session) return send(res, 401, { error: "session_required" });
      if (path === "/api/regions" && req.method === "GET")
        return send(res, 200, store.listRegions(session.guest));
      const match = path.match(
        /^\/api\/regions\/([a-z0-9-]+)\/cities\/(\d+)(?:\/(claim|commands))?$/,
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
          claimed: !!site.owner,
          revision: site.revision,
          state: site.state ? JSON.parse(site.state) : null,
        });
      }
      if (req.method !== "POST") return send(res, 405, { error: "method" });
      if (action === "claim") {
        const result = store.claim(
          regionId,
          uid,
          session.guest,
          makeCity(null, uid).serialize(),
        );
        if (result.ok)
          notify({ type: "region_changed", region: regionId, uid });
        return send(res, 200, result);
      }
      if (action !== "commands") return send(res, 404, { error: "not_found" });
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 8192)
          return send(res, 413, { error: "body_too_large" });
      }
      const command = JSON.parse(body);
      const result = store.edit(
        regionId,
        uid,
        session.guest,
        command.revision,
        command.id,
        (state) => {
          const city = makeCity(state, uid);
          let result;
          switch (command.type) {
            case "road":
              if (!point(command.a) || !point(command.b))
                throw Error("invalid_command");
              result = city.road(command.a, command.b);
              break;
            case "plop":
              if (
                !point(command.point) ||
                !["r", "c", "i", "power", "water"].includes(command.category) ||
                !Number.isFinite(command.rotation) ||
                Math.abs(command.rotation) > Math.PI * 2
              )
                throw Error("invalid_command");
              result = city.plop(
                command.point,
                command.category,
                command.rotation,
              );
              break;
            case "bulldoze":
              if (!point(command.point)) throw Error("invalid_command");
              result = city.bulldoze(command.point);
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
      ws.alive = true;
      ws.on("pong", () => {
        ws.alive = true;
      });
      ws.send(JSON.stringify({ type: "connected" }));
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
  // Provisional one-minute-per-second cadence, matching the current native development simulation.
  const clock = setInterval(() => {
    if (!sockets.clients.size) return;
    for (const site of store
      .listRegions()
      .flatMap((r) => r.sites.map((s) => ({ ...s, region: r.id })))) {
      if (!site.claimed) continue;
      try {
        store.advance(site.region, site.uid, (state) => {
          const city = makeCity(state, site.uid);
          city.tick();
          return city.serialize();
        });
        notify({ type: "city_changed", region: site.region, uid: site.uid });
      } catch (error) {
        console.error("City tick failed:", error.message);
      }
    }
  }, 1000);
  clock.unref();
  server.on("close", () => {
    clearInterval(clock);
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
