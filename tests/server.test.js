import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegionServer } from "../server/app.js";
import { WebSocket } from "ws";
import { once } from "node:events";

test("two HTTP guests share claims and server-validated city edits", async () => {
  const { server, close } = await createRegionServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (
    path,
    { cookie, body, method = body ? "POST" : "GET", origin = base } = {},
  ) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      status: response.status,
      cookie: response.headers.get("set-cookie")?.split(";")[0],
      data: await response.json(),
    };
  };
  try {
    const alice = await request("/api/session", { body: {} }),
      bob = await request("/api/session", { body: {} });
    assert.equal(alice.status, 200);
    assert.notEqual(alice.cookie, bob.cookie);
    const a = { cookie: alice.cookie },
      b = { cookie: bob.cookie };
    const spectator = new WebSocket(base.replace("http:", "ws:") + "/ws", {
      headers: { Origin: base, Cookie: bob.cookie },
    });
    await once(spectator, "open");
    assert.equal((await request("/api/regions")).status, 401);
    const region = (await request("/api/regions", a)).data[0];
    assert.equal(region.name, "Cape Trinity");
    assert.equal(region.sites.length, 3);
    const city = "/api/regions/cape-trinity/cities/1026";
    const changed = once(spectator, "message");
    const claims = await Promise.all([
      request(city + "/claim", { ...a, body: {} }),
      request(city + "/claim", { ...b, body: {} }),
    ]);
    assert.equal(JSON.parse((await changed)[0]).type, "region_changed");
    assert.equal(claims.filter((r) => r.data.ok).length, 1);
    const owner = claims[0].data.ok ? a : b,
      other = claims[0].data.ok ? b : a;
    assert.equal((await request(city, other)).data.mine, false);
    const build = {
      id: "build_road_01",
      revision: 0,
      type: "road",
      a: { x: 0, y: -128 },
      b: { x: 128, y: -128 },
    };
    assert.equal(
      (await request(city + "/commands", { ...other, body: build })).data.code,
      "not_owner",
    );
    assert.equal(
      (
        await request(city + "/commands", {
          ...owner,
          body: build,
          origin: "https://evil.example",
        })
      ).status,
      403,
    );
    assert.equal(
      (await request(city + "/commands", { ...owner, body: build })).data.ok,
      true,
    );
    assert.equal(
      (await request(city + "/commands", { ...owner, body: build })).data
        .revision,
      1,
    );
    const saved = (await request(city, other)).data;
    assert.equal(saved.state.roads.filter((r) => !r.gateway).length, 1);
    assert.ok(saved.state.roads.filter((r) => r.sourceEntry).length > 100);
    assert.equal(saved.state.cash, 49488);
    assert.equal(
      (
        await request(city + "/commands", {
          ...owner,
          body: {
            ...build,
            id: "invalid_road",
            revision: 1,
            a: { x: 999999, y: 0 },
          },
        })
      ).status,
      400,
    );
    assert.equal((await request("/server/store.js")).status, 404);
  } finally {
    await close();
  }
});
