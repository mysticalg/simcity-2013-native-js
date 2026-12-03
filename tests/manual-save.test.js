import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegionServer } from "../server/app.js";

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
  try {
    await req("session", {});
    const path = "regions/cape-trinity/cities/1026";
    await req(path + "/claim", {});
    const initial = await req(path);
    await new Promise((r) => setTimeout(r, 80));
    assert.deepEqual((await req(path)).state, initial.state);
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
    await host.close();
  }
});
