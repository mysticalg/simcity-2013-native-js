import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

test("native zone/global decoder rejects malformed state and preserves original signed values", () => {
  const result = spawnSync(process.platform === "win32" ? "python" : "python3",
    ["tests/bootstrap_globals_test.py"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const fixture = readFileSync("tests/fixtures/cape-1026-global-tail.bin");
  const receipt = JSON.parse(readFileSync("tests/fixtures/cape-1026-global-tail.json"));
  assert.equal(createHash("sha256").update(fixture).digest("hex"), receipt.sha256);
});

test("all source global documents match site metadata, bootstrap provenance and content hashes", () => {
  let count = 0;
  for (const template of ["cape-trinity", "sunrunner-bay", "whitewater-valley"]) {
    const base = `assets/regions/${template}/`;
    const manifest = JSON.parse(readFileSync(base + "region.json"));
    for (const site of manifest.sites) {
      count++;
      const raw = readFileSync(base + site.initialGlobals);
      const document = JSON.parse(raw);
      assert.equal(Object.keys(document.amounts).length, 2426);
      assert.equal(document.source.decompressedSha256, manifest.files[site.paths].source.decompressedSha256);
      assert.equal(document.consumedBytes + document.remainingBytes, document.source.totalBytes);
      assert.equal(document.remainingBytes, 276);
      assert.equal(document.amounts["3136055a"], site.initialWind.direction);
      assert.equal(document.amounts["66e9b6bc"], site.initialWind.speed);
      assert.equal(createHash("sha256").update(raw).digest("hex"), manifest.files[site.initialGlobals].sha256);
      assert.ok(Object.values(document.amounts).every(n => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff));
      assert.equal(document.capacities, undefined);
    }
  }
  assert.equal(count, 10);
});
