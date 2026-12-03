import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRegionServer } from "../server/app.js";
import { bootstrapRoads } from "../src/terrain.js";
const base = new URL("../assets/regions/sunrunner-bay/", import.meta.url),
  region = JSON.parse(readFileSync(new URL("region.json", base)));
test("Sunrunner Bay retains distinct original terrain, city identities and complete extraction receipts", () => {
  assert.equal(region.template, "TwinCities");
  assert.equal(region.environment, "db25018c");
  assert.deepEqual(
    region.sites.map((s) => [s.uid, s.name, s.environment]),
    [
      [1026, "Corsair Coast", "aead7581"],
      [1027, "Plunder Point", "89190d64"],
    ],
  );
  for (const [file, receipt] of Object.entries(region.files))
    assert.equal(
      createHash("sha256")
        .update(readFileSync(new URL(file, base)))
        .digest("hex"),
      receipt.sha256,
      file,
    );
  assert.notDeepEqual(
    readFileSync(new URL("1026-height.u16", base)),
    readFileSync(new URL("../cape-trinity/1026-height.u16", base)),
  );
  const [ox, oy] = region.terrain.origin,
    span = (region.terrain.size - 1) * region.terrain.spacing;
  for (const site of region.sites) {
    assert.ok(
      site.origin[0] - 1024 >= ox && site.origin[0] + 1024 <= ox + span,
    );
    assert.ok(
      site.origin[1] - 1024 >= oy && site.origin[1] + 1024 <= oy + span,
    );
    assert.equal(site.maps.length, 33);
    const paths = JSON.parse(readFileSync(new URL(site.paths, base)));
    assert.ok(bootstrapRoads(paths.curves).length > 0);
  }
});
test("same city UID in two original templates uses separate layouts, claims and saves", async () => {
  const host = await createRegionServer();
  await new Promise((r) => host.server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${host.server.address().port}`;
  let cookie;
  const req = async (path, body, templates = false) => {
    const response = await fetch(origin + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(templates ? { "X-SimCity-Region-Templates": "1" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    cookie ??= response.headers.get("set-cookie")?.split(";")[0];
    return response.json();
  };
  try {
    await req("session", {});
    assert.equal((await req("regions")).length, 9);
    const regions = await req("regions", undefined, true);
    assert.equal(regions.length, 11);
    assert.equal(
      regions.reduce((n, r) => n + r.sites.length, 0),
      34,
    );
    const cape = "regions/cape-trinity/cities/1026",
      sun = "regions/sunrunner-bay/cities/1026";
    assert.equal((await req(cape + "/claim", {})).ok, true);
    assert.equal((await req(sun + "/claim", {})).ok, true);
    const a = await req(cape),
      b = await req(sun);
    assert.notDeepEqual(a.state.roads, b.state.roads);
    assert.equal(
      b.state.roads.length,
      bootstrapRoads(
        JSON.parse(readFileSync(new URL("1026-paths.json", base))).curves,
      ).length,
    );
    const result = await req(sun + "/commands", {
      type: "batch",
      id: "sunrunner-save-001",
      revision: b.revision,
      actions: [
        { type: "tax", value: 13 },
        { type: "ticks", value: 2 },
      ],
    });
    assert.equal(result.ok, true);
    assert.equal((await req(sun)).state.tax, 13);
    assert.deepEqual((await req(cape)).state, a.state);
  } finally {
    await host.close();
  }
});

test("Whitewater Valley preserves all five source sites and aligned overview samples", () => {
 const base = new URL("../assets/regions/whitewater-valley/", import.meta.url);
 const region = JSON.parse(readFileSync(new URL("region.json", base)));
 assert.equal(region.template, "Confluence");
 assert.equal(region.environment, "beaf0510");
 assert.deepEqual(region.sites.map(s=>s.name),["Brakeman's Folly","Whitewater Crossing","Twain","Elm Grove","Riverbend"]);
 assert.deepEqual(region.sites[2].origin,[2550,-1856]);
 assert.ok(region.terrain.origin.every(v=>v%8===0));
 for(const [file,receipt] of Object.entries(region.files)) assert.equal(createHash("sha256").update(readFileSync(new URL(file,base))).digest("hex"),receipt.sha256,file);
 for(const site of region.sites) {
  assert.equal(site.maps.length,33);
  assert.ok(bootstrapRoads(JSON.parse(readFileSync(new URL(site.paths,base))).curves).length>0);
  for(let axis=0;axis<2;axis++) {assert.ok(site.origin[axis]-1024>=region.terrain.origin[axis]);assert.ok(site.origin[axis]+1024<=region.terrain.origin[axis]+12288);}
 }
});
