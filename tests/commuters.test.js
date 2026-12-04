import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { residentialRoles, City } from "../src/simulation.js";
const json = (p) =>
  JSON.parse(readFileSync(new URL("../assets/" + p, import.meta.url)));
test("original worker transport record fixtures decode before the trailing agent/handler fields", () => {
  const result = spawnSync(
    process.platform === "win32" ? "python" : "python3",
    ["tests/erz_unit_parser_test.py"],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});
test("recovered worker departure records preserve source identity and real car transport IDs", () => {
  const recovered = json("rules/commuters.json");
  assert.equal(
    recovered.source.sha256,
    "a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381",
  );
  const launch = recovered.rules["751b1a2c"];
  assert.equal(launch.handlerId, 0x54abdf8c);
  assert.equal(launch.transportId, 0x66b91bdf);
  assert.equal(launch.transports.length, 4);
  assert.equal(launch.transports[0].sink, 464976187);
  assert.deepEqual(launch.agentTests.map(t => [t.typeId, t.range[0], t.rangeBits[1]]),
    [[0x1bb6f93b, 400, 0x7f7ffffe]]);
  assert.equal(recovered.rules["07a49947"].schedule.rate, 30);
});

test("original worker and bus agent fixtures retain their exact source bytes and offsets", () => {
  const folder = new URL("./fixtures/", import.meta.url);
  const source = JSON.parse(readFileSync(new URL("agent-tests-source.json", folder)));
  assert.equal(source.source.sha256, json("rules/commuters.json").source.sha256);
  assert.equal(source.records["03d4180a"].recordOffset, 3372857);
  for (const [id, record] of Object.entries(source.records)) {
    const header = readFileSync(new URL(`${id}.bin`, folder));
    const tests = readFileSync(new URL(`${id}-agent-tests.bin`, folder));
    assert.equal(createHash("sha256").update(header).digest("hex"), record.recordSha256);
    assert.equal(createHash("sha256").update(tests).digest("hex"), record.testBytesSha256);
    assert.equal(header.readUInt32BE(31 * 4), record.poolOffset);
    assert.equal(header.readUInt32BE(32 * 4), record.count);
    assert.equal(tests.length, record.count * 12);
  }
});
test("residential labour uses original role capacities instead of a fixed population fraction", () => {
  const catalog = json("catalog.json"),
    recovered = json("rules/commuters.json");
  for (const asset of catalog.filter((a) => a.category === "r")) {
    const roles = residentialRoles(asset);
    assert.deepEqual(roles, recovered.residentialRoles[asset.id]);
    assert.equal(roles.workers + roles.shoppers, roles.population);
  }
  const city = new City(catalog, json("rules/economy.json"));
  const lot = city.parcel({ x: 30, y: -400 }, "r");
  lot.grown = true;
  lot.occupancy = 1;
  city.lots = [lot];
  city.recompute();
  assert.equal(city.stats.workers, residentialRoles(city.asset(lot)).workers);
  assert.equal(city.stats.shoppers, residentialRoles(city.asset(lot)).shoppers);
});
