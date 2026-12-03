import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const base = new URL("../assets/regions/cape-trinity/", import.meta.url);
const region = JSON.parse(readFileSync(new URL("region.json", base)));
test("recovered original region files match extraction receipts and city identities", () => {
  assert.deepEqual(
    region.sites.map((s) => [s.uid, s.name, s.environment]),
    [
      [1026, "Trinity Point", "c8156be2"],
      [1027, "Clearwater", "80ed9b57"],
      [1028, "Norwich Hills", "bf054698"],
    ],
  );
  for (const [file, receipt] of Object.entries(region.files)) {
    const data = readFileSync(new URL(file, base));
    assert.equal(data.length, receipt.bytes, file);
    assert.equal(
      createHash("sha256").update(data).digest("hex"),
      receipt.sha256,
      file,
    );
  }
  assert.equal(
    readFileSync(new URL(region.terrain.file, base)).length,
    513 * 513 * 2,
  );
  assert.equal(readFileSync(new URL(region.ecology.file,base)).length,512*512*4);
  assert.deepEqual(Object.keys(region.detailTextures).sort(), [
    "cliff",
    "dirt",
    "grass",
    "sand",
  ]);
  const evidence = JSON.parse(
    readFileSync(new URL(region.shaderEvidence, base)),
  );
  assert.equal(evidence.grassHelper.normalUpExponent, 16);
  assert.equal(evidence.constants.kTriPlanarGroundTilingDetail, 30);
  assert.equal(evidence.constants.kTriPlanarCliffTilingDetail, 40);
  for (const site of region.sites) {
    assert.equal(
      readFileSync(new URL(site.terrain.file, base)).length,
      256 * 256 * 2,
    );
    assert.equal(site.maps.length, 33);
    const eco = readFileSync(new URL(site.ecology.file, base));
    assert.equal(eco.length, 128 * 128 * 4);
    for (let i = 3; i < eco.length; i += 4) assert.equal(eco[i], 255);
    for (const field of site.maps)
      assert.equal(
        readFileSync(new URL(field.file, base)).length,
        field.size ** 2 * 4,
      );
    const paths = JSON.parse(readFileSync(new URL(site.paths, base)));
    assert.ok(paths.curves.length > 100);
    for (const curve of paths.curves)
      assert.ok(
        curve.controls.length === 4 &&
          curve.controls.flat().every(Number.isFinite),
      );
  }
});
