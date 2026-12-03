import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HeightField, bootstrapRoads } from "../src/terrain.js";
import { City } from "../src/simulation.js";
test("heightfield cursor rays meet the sampled surface and miss outside the city", () => {
  const data = new ArrayBuffer(8),
    view = new DataView(data);
  for (let i = 0; i < 4; i++) view.setUint16(i * 2, 4928 + (i % 2) * 32, true);
  const terrain = new HeightField(data, {
    size: 2,
    spacing: 2048,
    origin: [-1024, -1024],
  });
  const vertical = terrain.intersectRay(
    { x: 0, y: 0, z: 100 },
    { x: 0, y: 0, z: -1 },
  );
  assert.ok(Math.abs(vertical.z - 0.5) < 0.001);
  const diagonal = terrain.intersectRay(
    { x: -512, y: 0, z: 100 },
    { x: 0.5, y: 0, z: -1 },
  );
  assert.ok(
    Math.abs(diagonal.z - terrain.height(diagonal.x, diagonal.y)) < 0.001,
  );
  assert.equal(
    terrain.intersectRay({ x: 2000, y: 0, z: 100 }, { x: 0, y: 0, z: -1 }),
    null,
  );
  assert.equal(
    terrain.intersectRay({ x: 0, y: 0, z: 100 }, { x: 0, y: 0, z: 1 }),
    null,
  );
});
const base = new URL("../assets/regions/cape-trinity/", import.meta.url),
  region = JSON.parse(readFileSync(new URL("region.json", base)));
const catalog = JSON.parse(
    readFileSync(new URL("../assets/catalog.json", import.meta.url)),
  ),
  rules = JSON.parse(
    readFileSync(new URL("../assets/rules/economy.json", import.meta.url)),
  );
test("original city height samples preserve datum, endian order, interpolation and edge clamping", () => {
  for (const site of region.sites) {
    const data = readFileSync(new URL(site.terrain.file, base)),
      terrain = new HeightField(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
        site.terrain,
        region,
      );
    for (const [x, y] of [
      [0, 0],
      [64, 129],
      [255, 255],
    ])
      assert.equal(
        terrain.height(-1024 + x * 8, -1024 + y * 8),
        data.readUInt16LE((y * 256 + x) * 2) / 32 - 154,
      );
    assert.equal(terrain.height(1024, 1024), terrain.height(1016, 1016));
    assert.equal(
      terrain.height(-1020, -1024),
      (terrain.height(-1024, -1024) + terrain.height(-1016, -1024)) / 2,
    );
  }
});
test("all original city sites have native avenue entrances, with dry-land construction enforced", () => {
  for (const site of region.sites) {
    const data = readFileSync(new URL(site.terrain.file, base)),
      terrain = new HeightField(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
        site.terrain,
        region,
      ),
      paths = JSON.parse(readFileSync(new URL(site.paths, base))),
      roads = bootstrapRoads(paths.curves);
    assert.ok(roads.length > 0, site.name);
    const city = new City(catalog, rules, { terrain, roads });
    assert.equal(city.roads.length, roads.length);
    assert.equal(city.connectedRoads().size, roads.length);
    assert.ok(city.nextId > Math.max(...roads.map((r) => r.id)));
    for (const road of roads)
      assert.ok(
        [road.a, road.b].every(
          (p) => Math.abs(p.x) <= 1024 && Math.abs(p.y) <= 1024,
        ),
      );
  }
  const data = new Uint16Array([4800, 4800, 4800, 4800]); // Below source sea raw=4928.
  const terrain = new HeightField(
      data.buffer,
      { size: 2, spacing: 2048, origin: [-1024, -1024] },
      region,
    ),
    city = new City(catalog, rules, { terrain });
  assert.equal(city.road({ x: 0, y: 0 }, { x: 128, y: 0 }).ok, false);
  assert.equal(
    city.canPlace({ x: 0, y: 0, w: 16, h: 16 }),
    "This lot is in water.",
  );
  assert.equal(city.cash, 50000);
});
