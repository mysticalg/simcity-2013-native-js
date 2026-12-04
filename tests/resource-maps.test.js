import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeResourceMap, resourceMapLoader, RESOURCE_MAPS } from "../src/resource-maps.js";

test("original signed little-endian maps retain values and empty fields stay empty", () => {
  const buffer = new ArrayBuffer(16), view = new DataView(buffer);
  [-12, 0, 32767, 65534].forEach((v, i) => view.setInt32(i * 4, v, true));
  const field = decodeResourceMap(buffer, 2);
  assert.deepEqual([...field.values], [-12, 0, 32767, 65534]);
  assert.deepEqual([...field.pixels], [0, 0, 128, 255]);
  assert.equal(field.minimum, -12);
  assert.equal(field.maximum, 65534);
  assert.deepEqual([...decodeResourceMap(new ArrayBuffer(16), 2).pixels], [0, 0, 0, 0]);
  assert.throws(() => decodeResourceMap(buffer, 3), /dimensions/);
});

test("field loading is lazy, deduplicated and retries failed reads", async () => {
  let reads = 0;
  const load = resourceMapLoader({ site: { maps: [{ id: RESOURCE_MAPS[4].id, file: "water", size: 2 }] } }, async file => {
    assert.equal(file, "water");
    if (++reads === 1) throw Error("offline");
    return new ArrayBuffer(16);
  });
  assert.equal(reads, 0);
  await assert.rejects(load(4), /offline/);
  const [a, b] = await Promise.all([load(4), load(4)]);
  assert.equal(a, b);
  assert.equal(reads, 2);
  assert.throws(() => load(5), /unavailable/);
});

test("every published original city has the five correctly sized source fields", () => {
  for (const template of ["cape-trinity", "sunrunner-bay", "whitewater-valley"]) {
    const base = `assets/regions/${template}/`;
    const manifest = JSON.parse(readFileSync(base + "region.json"));
    for (const site of manifest.sites) for (const definition of Object.values(RESOURCE_MAPS)) {
      const map = site.maps.find(m => m.id === definition.id);
      assert.ok(map, `${template}/${site.uid}/${definition.name}`);
      const raw = readFileSync(base + map.file);
      const field = decodeResourceMap(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), map.size);
      assert.equal(field.size, 128);
    }
  }
});
