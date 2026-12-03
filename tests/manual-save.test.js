import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegionServer } from "../server/app.js";
import { WebSocket } from "ws";
import { once } from "node:events";

test("only an explicit batch save publishes local simulation and edits, atomically and idempotently", async () => {
  const host = await createRegionServer({ syncIntervalMs: 20 });
  await new Promise((r) => host.server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${host.server.address().port}`;
  let cookie;
  const req = async (path, body) => {
    const res = await fetch(base + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Origin: base,
        ...(cookie ? { Cookie: cookie } : {}),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    cookie ??= res.headers.get("set-cookie")?.split(";")[0];
    return res.json();
  };
  let socket;
  try {
    await req("session", {});
    const path = "regions/cape-trinity/cities/1026";
    await req(path + "/claim", {});
    const initial = await req(path);
    const updated = host.store.city("cape-trinity", 1026).updated;
    socket = new WebSocket(base.replace("http", "ws") + "/ws", {
      headers: { Origin: base, Cookie: cookie },
    });
    const ready = once(socket, "message");
    await ready;
    socket.send(
      JSON.stringify({
        type: "watch",
        region: "cape-trinity",
        uid: 1026,
        paused: true,
      }),
    );
    await new Promise((r) => setTimeout(r, 80));
    assert.deepEqual((await req(path)).state, initial.state);
    assert.equal(
      host.store.city("cape-trinity", 1026).updated,
      updated,
      "unsaved draft watch must make no checkpoint writes",
    );
    const batch = {
      type: "batch",
      id: "manual-save-001",
      revision: initial.revision,
      actions: [
        { type: "tax", value: 12 },
        { type: "ticks", value: 5 },
        { type: "speed", value: 0 },
      ],
    };
    const saved = await req(path + "/commands", batch);
    assert.equal(saved.ok, true);
    const after = await req(path);
    assert.equal(after.state.tax, 12);
    assert.equal(after.state.minute, initial.state.minute + 5);
    assert.equal(after.state.speed, 0);
    assert.deepEqual(await req(path + "/commands", batch), saved);
    const bad = await req(path + "/commands", {
      type: "batch",
      id: "manual-save-002",
      revision: saved.revision,
      actions: [
        { type: "tax", value: 15 },
        { type: "ticks", value: -1 },
      ],
    });
    assert.equal(bad.error, "invalid_command");
    assert.deepEqual((await req(path)).state, after.state);
  } finally {
    socket?.terminate();
    await host.close();
  }
});
