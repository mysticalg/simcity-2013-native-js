import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname, dirname } from "node:path";
import { RegionStore } from "./store.js";
import { City } from "../src/simulation.js";
import { WebSocketServer } from "ws";
import { HeightField, bootstrapRoads } from "../src/terrain.js";
import { encodeSnapshot } from "./snapshots.js";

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
  const [catalog, rules, region] = await Promise.all(
    [
      "assets/catalog.json",
      "assets/rules/economy.json",
      "assets/regions/cape-trinity/region.json",
    ].map(jsonFile),
  );
  const roadTypes = await jsonFile("assets/roads/catalog.json");
  const trafficRules = await jsonFile("assets/roads/traffic-runtime.json");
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
  for (let i = 2; i <= 9; i++)
    store.seedRegion({
      ...region,
      id: `cape-trinity-${i}`,
      name: `Cape Trinity ${i}`,
      sites: region.sites,
    });
  const makeCity = (state, uid) => {
    const city = new City(catalog, rules, {
      ...layouts.get(uid),
      roadTypes,
      trafficRules,
    });
    if (state) city.restore(state);
    return city;
  };
  const cityClocks = new Map();
  let shuttingDown = false;
  const clockKey = (region, uid) => `${region}:${uid}`;
  const advanceClock = (city, region, uid) => {
    const key = clockKey(region, uid),
      now = performance.now(),
      clock = cityClocks.get(key);
    if (!clock) {
      cityClocks.set(key, { at: now, fraction: 0 });
      return;
    }
    const elapsed =
        Math.max(0, (now - clock.at) / 1000) * city.speed + clock.fraction,
      minutes = Math.floor(elapsed);
    clock.at = now;
    clock.fraction = elapsed - minutes;
    if (minutes) city.tick(minutes);
  };
  const syncWatches = () => {
    if (shuttingDown) return;
    const active = new Set(
      [...sockets.clients]
        .filter((s) => s.readyState === 1 && s.watch && !s.paused)
        .map((s) => clockKey(s.watch.region, s.watch.uid)),
    );
    for (const key of cityClocks.keys())
      if (!active.has(key)) {
        const [region, uid] = key.split(":");
        const row = store.city(region, Number(uid));
        if (row?.owner && row.state)
          store.advance(region, Number(uid), (state) => {
            const city = makeCity(state, Number(uid));
            advanceClock(city, region, Number(uid));
            return city.serialize();
          });
        cityClocks.delete(key);
      }
    for (const key of active)
      if (!cityClocks.has(key))
        cityClocks.set(key, { at: performance.now(), fraction: 0 });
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
          makeCity(null, uid).serialize(),
        );
        if (result.ok) {
          if (cityClocks.has(clockKey(regionId, uid)))
            cityClocks.set(clockKey(regionId, uid), {
              at: performance.now(),
              fraction: 0,
            });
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
      if (action !== "commands") return send(res, 404, { error: "not_found" });
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 2097152)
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
          if (command.type !== "batch") advanceClock(city, regionId, uid);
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
                result = city.road(command.a, command.b);
                break;
              case "plop":
                if (
                  !point(command.point) ||
                  !["r", "c", "i", "power", "water"].includes(
                    command.category,
                  ) ||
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
      ws.on("close", syncWatches);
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
            syncWatches();
            return;
          }
          if (store.city(message.region, Number(message.uid)))
            ws.watch = { region: message.region, uid: Number(message.uid) };
          syncWatches();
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
  // Viewed cities advance at the same rate, persisted and synchronized in economical batches.
  const clock = setInterval(() => {
    const watched = new Map();
    for (const socket of sockets.clients)
      if (socket.watch && !socket.paused && socket.readyState === 1)
        watched.set(`${socket.watch.region}:${socket.watch.uid}`, socket.watch);
    for (const site of watched.values()) {
      const row = store.city(site.region, site.uid);
      if (!row?.owner || JSON.parse(row.state).speed === 0) continue;
      try {
        store.advance(site.region, site.uid, (state) => {
          const city = makeCity(state, site.uid);
          advanceClock(city, site.region, site.uid);
          return city.serialize();
        });
        notify({ type: "city_changed", region: site.region, uid: site.uid });
      } catch (error) {
        console.error("City tick failed:", error.message);
      }
    }
  }, syncIntervalMs);
  clock.unref();
  server.on("close", () => {
    clearInterval(clock);
    clearInterval(heartbeat);
    sockets.close();
    store.close();
  });
  const close = async () => {
    shuttingDown = true;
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
