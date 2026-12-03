import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { createRegionServer } from "../server/app.js";
test("regions isolate ownership and city clocks; a paused city does not pause its neighbour", async () => {
  const { server, close } = await createRegionServer({ syncIntervalMs: 1000 });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const session = await fetch(base + "/api/session", {
      method: "POST",
      headers: { Origin: base },
    }),
    cookie = session.headers.get("set-cookie").split(";")[0];
  const request = async (path, body) => {
    const response = await fetch(base + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Origin: base,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return response.json();
  };
  try {
    const regions = await request("regions");
    assert.equal(regions.length, 9);
    assert.equal(regions.flatMap((r) => r.sites).length, 27);
    const a = "regions/cape-trinity/cities/1026",
      b = "regions/cape-trinity/cities/1027";
    await request(a + "/claim", {});
    await request(b + "/claim", {});
    await request(a + "/commands", {
      id: "clock_pause",
      revision: 0,
      type: "speed",
      value: 0,
    });
    await request(b + "/commands", {
      id: "clock_fast_",
      revision: 0,
      type: "speed",
      value: 3,
    });
    const sockets = [];
    for (const uid of [1026, 1027]) {
      const ws = new WebSocket(base.replace("http:", "ws:") + "/ws", {
        headers: { Origin: base, Cookie: cookie },
      });
      const connected = once(ws, "message");
      await connected;
      ws.send(JSON.stringify({ type: "watch", region: "cape-trinity", uid }));
      sockets.push(ws);
    }
    const event = await Promise.race([
      once(sockets[1], "message"),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("No independent city tick")), 5000),
      ),
    ]);
    assert.equal(JSON.parse(event[0]).region, "cape-trinity");
    assert.equal(JSON.parse(event[0]).uid, 1027);
    const paused = await request(a),
      fast = await request(b);
    assert.equal(paused.state.minute, 480);
    assert.ok(fast.state.minute > 480);
    assert.equal(paused.state.speed, 0);
    assert.equal(fast.state.speed, 3);
    const other = await request("regions/cape-trinity-3/cities/1026");
    assert.equal(other.claimed, false);
  } finally {
    await close();
  }
});
