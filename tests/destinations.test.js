import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sinkAdmission, admittedSinkBindings } from "../src/sink-admission.js";
import { ResourceBins } from "../src/bin-rules.js";
import { transportAllowsPath, buildRoadNetwork } from "../src/road-network.js";
const json = (p) =>
  JSON.parse(readFileSync(new URL("../assets/" + p, import.meta.url)));
const data = json("rules/destinations.json"),
  traffic = json("roads/traffic.json"),
  sink = data.sinks["1bb6f93b"];
const state = () => ({
  simulating: true,
  localFlags: 1n << 19n,
  local: new ResourceBins([
    [sink.resource, 2, 7],
    ...sink.binTests.map((t) => [t.resource, 0, 4]),
  ]),
});
test("original workplace admission requires active flags, accepted handler, wanted amount and bin tests", () => {
  const unit = state();
  assert.equal(sinkAdmission(sink, unit, 0x54abdf8c).capacity, 2);
  unit.localFlags |= 1n << 8n;
  assert.equal(sinkAdmission(sink, unit, 0x54abdf8c).reason, "flags");
  unit.localFlags = 1n << 19n;
  assert.equal(sinkAdmission(sink, unit, 0xe7565405).reason, "handler");
  const test = unit.local.get(sink.binTests[0].resource);
  test.amount = test.capacity;
  assert.equal(sinkAdmission(sink, unit, 0x54abdf8c).reason, "bin-test");
  test.amount = 0;
  unit.local.get(sink.resource).amount = 0;
  assert.equal(sinkAdmission(sink, unit, 0x54abdf8c).capacity, 0);
  unit.simulating = false;
  assert.equal(sinkAdmission(sink, unit, 0x54abdf8c).reason, "not-simulating");
});
test("sink evaluation does not invent missing state or ignore unresolved modifiers", () => {
  assert.throws(
    () => sinkAdmission(sink, { simulating: true }, 0x54abdf8c),
    /Missing native unit flag/,
  );
  assert.throws(
    () => sinkAdmission({ ...sink, modifierAmount: 1 }, state(), 0x54abdf8c),
    /Unsupported original sink/,
  );
  const connected = { ...sink, connected: true };
  assert.throws(
    () => sinkAdmission(connected, state(), 0x54abdf8c),
    /connected-unit/,
  );
  const unit = state();
  unit.connected = [{ local: new ResourceBins([[sink.resource, 1, 3]]) }];
  assert.equal(sinkAdmission(connected, unit, 0x54abdf8c).capacity, 3);
});
test("native transport filter absence permits paths; explicit unknown filters never fall back to all paths", () => {
  const car = traffic.carAgents["40e0c600:66b91bdf"],
    road = { id: 0, a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, gateway: true };
  assert.equal(car.pathFilterKnown, true);
  assert.equal(car.pathFilter, null);
  assert.equal(transportAllowsPath(traffic, road, car), true);
  assert.equal(
    transportAllowsPath(traffic, road, { ...car, pathFilter: 0x12345678 }),
    false,
  );
  assert.equal(
    buildRoadNetwork([road], traffic, undefined, {
      ...car,
      pathFilter: 0x12345678,
    }).edges.length,
    0,
  );
  const filter = traffic.paths["13e5fc33"].filters[0];
  assert.equal(
    transportAllowsPath(traffic, road, { ...car, pathFilter: filter }),
    true,
  );
  assert.throws(
    () =>
      buildRoadNetwork([], traffic, undefined, {
        ...car,
        pathFilterKnown: false,
      }),
    /Missing original transport/,
  );
});
test("source bindings retain competing delivery rows and exclude unregistered point types from homes", () => {
  const jobs = Object.values(data.bindings)
    .flat()
    .filter((r) => r.sink === "1bb6f93b");
  assert.ok(new Set(jobs.map((r) => r.rule)).size > 1);
  const rows = [jobs[0], jobs.find((r) => r.rule !== jobs[0].rule)];
  const fixture = { ...data, bindings: { fixture: rows } };
  assert.equal(
    admittedSinkBindings(fixture, "fixture", state(), 0x54abdf8c).length,
    2,
  );
  const residences = json("catalog.json").filter((a) => a.category === "r");
  assert.ok(
    residences.every(
      (a) => !data.bindings[a.id].some((r) => r.sink === "1bb6f93b"),
    ),
  );
  assert.equal(data.transports["66b91bdf"].maxSpeed, 12);
});
test("small live routing data matches recovered evidence and omits unused source receipts", () => {
  const live = json("roads/traffic-runtime.json");
  assert.deepEqual(live.paths, traffic.paths);
  assert.deepEqual(
    live.carAgents["40e0c600:66b91bdf"],
    traffic.carAgents["40e0c600:66b91bdf"],
  );
  assert.equal(Object.keys(live.carAgents).length, 1);
  assert.equal(live.sources, undefined);
  assert.ok(JSON.stringify(live).length < JSON.stringify(traffic).length / 4);
});

test("native sink key inversion, missing-key fallback and per-registration overrides remain distinct", () => {
 const unit = state();
 assert.equal(sinkAdmission({...sink,invert:false},unit,0x54abdf8c).capacity,5);
 unit.local.get(sink.resource).amount=7;
 assert.equal(sinkAdmission({...sink,invert:false},unit,0x54abdf8c).capacity,0);
 assert.equal(sinkAdmission(sink,unit,0x54abdf8c).capacity,7);
 const absent={...sink,resource:123};
 assert.equal(sinkAdmission(absent,unit,0x54abdf8c).capacity,10);
 unit.connected=[];
 assert.equal(sinkAdmission({...absent,connected:true},unit,0x54abdf8c).capacity,0);
 assert.equal(sinkAdmission({...sink,resource:null},unit,0x54abdf8c).capacity,10);
 const overrides={...data,bindings:{fixture:[{sink:"1bb6f93b",rule:"one",keyResource:456},{sink:"1bb6f93b",rule:"two",keyResource:0}]}};
 unit.local.set(456,4,9);
 const admitted=admittedSinkBindings(overrides,"fixture",unit,0x54abdf8c);
 assert.deepEqual(admitted.map(row=>row.capacity),[4,7]);
 assert.equal(data.sinks["1bb6f93b"].resource,sink.resource);
 unit.local.get(456).amount=0;
 assert.deepEqual(admittedSinkBindings(overrides,"fixture",unit,0x54abdf8c).map(row=>row.rule),["two"]);
 unit.localFlags=0n;
 assert.equal(sinkAdmission(absent,unit,0x54abdf8c).capacity,0,"fallback cannot bypass admission tests");
});
