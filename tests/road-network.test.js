import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildRoadNetwork,
  shortestRoadRoute,
  laneTable,
  CAR_HANDLER,
} from "../src/road-network.js";
const rules = JSON.parse(
  readFileSync(new URL("../assets/roads/traffic.json", import.meta.url)),
);
const road = (id, a, b, extra = {}) => ({
  id,
  a: { x: a[0], y: a[1] },
  b: { x: b[0], y: b[1] },
  ...extra,
});
test("recovered simulation tables retain lanes, lane widths, budget resource and car agent speeds", () => {
  for (const [entry, count, width, cost] of [
    [0x13e5fc33, 1, 4.5, 4],
    [0x22a85851, 2, 3.2, 8],
    [0xf8900236, 2, 4.4, 10],
    [0x82e62ca6, 3, 5.45, 20],
  ]) {
    const row = laneTable(rules, { sourceEntry: entry });
    assert.equal(row.lanesPerDirection, count);
    assert.ok(Math.abs(row.width - width) < 1e-6);
    const profile = rules.paths[entry.toString(16)];
    assert.equal(profile.unitCost, cost);
    assert.equal(profile.costResource, 0x37964372);
  }
  assert.equal(rules.carAgents["40e0c600:e3101f25"].maxSpeed, 15);
  assert.equal(rules.carAgents["40e0c600:e3101f25"].handler, CAR_HANDLER);
  assert.match(
    rules.sources["00b1b104:40e0c600:e3101f25"].sha256,
    /^[a-f0-9]{64}$/,
  );
});
test("routing splits crossings and collinear overlaps while keeping isolated roads disconnected", () => {
  const roads = [
    road(0, [-100, 0], [100, 0], { gateway: true }),
    road(1, [0, -100], [0, 100]),
    road(2, [0, 80], [0, 200]),
    road(3, [150, 150], [200, 150]),
  ];
  const network = buildRoadNetwork(roads, rules);
  assert.deepEqual([...network.reachableRoads].sort(), [0, 1, 2]);
  const start = network.nodes.findIndex((n) => n.x === -100 && n.y === 0),
    end = network.nodes.findIndex((n) => n.x === 0 && n.y === 200);
  const route = shortestRoadRoute(network, start, end);
  assert.equal(route.distance, 300);
  assert.equal(
    shortestRoadRoute(
      network,
      start,
      network.nodes.findIndex((n) => n.x === 200 && n.y === 150),
    ),
    null,
  );
});
test("road handlers gate reachability and float endpoint attachments preserve native entrances", () => {
  const roads = [
    road(0, [0.2, 0.2], [100.2, 0.2], { gateway: true }),
    road(1, [50, 0.5], [50, 100]),
    road(2, [50, 100], [100, 100], { sourceEntry: 0x11111111 }),
  ];
  const network = buildRoadNetwork(roads, rules);
  assert.deepEqual([...network.reachableRoads].sort(), [0, 1]);
  assert.equal(
    network.edges.some((e) => e.road === 2),
    false,
  );
  assert.equal(buildRoadNetwork(roads, rules, 0x11111111).edges.length, 0);
});
