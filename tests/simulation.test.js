import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { City } from "../src/simulation.js";
import { PadInput, deadzone } from "../src/input.js";
const catalog = JSON.parse(
  await readFile(new URL("../assets/catalog.json", import.meta.url), "utf8"),
);
const economyRules = JSON.parse(
  await readFile(
    new URL("../assets/rules/economy.json", import.meta.url),
    "utf8",
  ),
);

test("streets attach to nearby original floating-point avenue controls", () => {
  const city = new City(catalog, economyRules);
  city.roads = [
    {
      id: 0,
      a: { x: -100.5, y: 0.3 },
      b: { x: 100.5, y: 40.3 },
      gateway: true,
    },
  ];
  const result = city.road({ x: 0, y: 20 }, { x: 0, y: 128 });
  assert.equal(result.ok, true);
  assert.equal(city.connectedRoads().has(city.roads.at(-1).id), true);
  assert.ok(Math.abs(city.roads.at(-1).a.y - 20.3) < 1);
});

test("catalog preserves recovered house, turbine and water-tower values", () => {
  const house = catalog.find(
    (a) => a.category === "r" && a.name.includes("W1D1"),
  );
  assert.equal(house.props["0a7917cb"], 6);
  const tower = catalog.find((a) => a.category === "water");
  assert.equal(tower.props["0a8a41da"], 3500);
  assert.equal(tower.props["09ae19d7"], 100);
  assert.equal(
    catalog.find((a) => a.category === "turbine").props["0a8a41da"],
    5000,
  );
});
test("disconnected zoning cannot grow, road intersection connects to region", () => {
  const c = new City(catalog, economyRules);
  assert.equal(c.road({ x: 150, y: 0 }, { x: 400, y: 0 }).ok, true);
  assert.equal(c.plop({ x: 240, y: 30 }, "r").ok, true);
  c.tick(20);
  assert.equal(c.lots[0].grown, false);
  assert.equal(c.road({ x: 0, y: -128 }, { x: 0, y: 0 }).ok, true);
  assert.equal(c.road({ x: 0, y: 0 }, { x: 150, y: 0 }).ok, true);
  c.tick(1);
  assert.equal(c.lots[0].grown, true);
  assert.equal(c.lots[0].connected, true);
});
test("wind plop deducts recovered base and preplaced turbine costs", () => {
  const c = new City(catalog, economyRules);
  const cash = c.cash;
  const result = c.plop({ x: 72, y: -240 }, "power");
  assert.equal(result.ok, true, result.message);
  assert.equal(cash - c.cash, 8000);
  assert.equal(c.stats.expenses, 80);
  assert.equal(c.stats.jobs, 13);
  assert.ok(c.stats.power > 0);
  c.tick(60);
  assert.equal(c.cash, 41920);
  assert.equal(c.budgetTrace.debit.id, economyRules.debit.id);
  assert.equal(c.budgetTrace.debit.applied, 80);
});
test("occupied lots and insufficient funds leave city unchanged", () => {
  const c = new City(catalog, economyRules);
  assert.equal(c.plop({ x: 72, y: -240 }, "power").ok, true);
  const cash = c.cash;
  assert.equal(c.plop({ x: 72, y: -240 }, "power").ok, false);
  assert.equal(c.cash, cash);
  c.cash = 10;
  assert.equal(c.plop({ x: -40, y: -240 }, "water").ok, false);
  assert.equal(c.lots.length, 1);
});
test("disconnecting a road cuts utility access; gateway cannot be bulldozed", () => {
  const c = new City(catalog, economyRules);
  c.road({ x: 0, y: -128 }, { x: 256, y: -128 });
  const p = c.plop({ x: 120, y: -88 }, "water");
  assert.equal(p.ok, true, p.message);
  assert.equal(c.lots[0].connected, true);
  assert.equal(c.bulldoze({ x: 64, y: -128 }).ok, true);
  assert.equal(c.lots[0].connected, false);
  assert.equal(c.bulldoze({ x: 0, y: -300 }).ok, false);
});
test("city save round trip preserves budget, lots and connectivity", () => {
  const c = new City(catalog, economyRules);
  c.plop({ x: 72, y: -240 }, "power");
  c.tick(60);
  const restored = new City(catalog, economyRules);
  restored.restore(c.serialize());
  assert.deepEqual(JSON.parse(restored.serialize()), JSON.parse(c.serialize()));
  assert.deepEqual(restored.stats, c.stats);
});
test("invalid save is rejected before mutating a city", () => {
  const c = new City(catalog, economyRules),
    before = c.serialize();
  const data = JSON.parse(before);
  data.roads[0].a.x = "oops";
  assert.throws(() => c.restore(JSON.stringify(data)));
  assert.equal(c.serialize(), before);
});
test("pad deadzone suppresses drift and disconnection clears button edges", () => {
  assert.equal(deadzone(0.15), 0);
  assert.equal(deadzone(-0.15), 0);
  assert.equal(deadzone(1), 1);
  const p = new PadInput(),
    pad = {
      index: 0,
      connected: true,
      id: "Simulated standard controller",
      axes: [0.1, 0, 0.5, 0],
      buttons: [{ pressed: true }],
    };
  assert.equal(p.sample([pad]).pressed[0], true);
  assert.equal(p.sample([pad]).pressed[0], false);
  assert.equal(p.sample([]), null);
  assert.equal(p.sample([pad]).pressed[0], true);
});
