import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encodeSnapshot } from "../server/snapshots.js";
import { mergeSnapshot } from "../src/snapshots.js";
import { bootstrapRoads } from "../src/terrain.js";
const paths = JSON.parse(
  readFileSync(
    new URL("../assets/regions/cape-trinity/1026-paths.json", import.meta.url),
  ),
);
test("native avenue layout transfers once; deltas preserve growth and budget without repeating roads", () => {
  const state = {
    format: 1,
    minute: 480,
    cash: 50000,
    tax: 9,
    speed: 1,
    nextId: 300,
    roads: bootstrapRoads(paths.curves),
    lots: [
      {
        id: 200,
        x: 0,
        y: 0,
        w: 16,
        h: 16,
        angle: 0,
        category: "r",
        asset: "house",
        age: 0,
        occupancy: 0,
        grown: false,
        abandoned: false,
      },
    ],
  };
  const full = encodeSnapshot(state),
    next = structuredClone(state);
  next.minute += 10;
  next.cash -= 40;
  Object.assign(next.lots[0], { age: 10, occupancy: 0.34, grown: true });
  const delta = encodeSnapshot(next, full.layoutKey),
    merged = mergeSnapshot(delta, full);
  assert.deepEqual(merged.state, next);
  assert.equal(merged.state.roads, full.state.roads);
  const firstBytes = Buffer.byteLength(JSON.stringify(full)),
    deltaBytes = Buffer.byteLength(JSON.stringify(delta));
  assert.ok(deltaBytes < firstBytes / 20, `${firstBytes} -> ${deltaBytes}`);
  assert.throws(() => mergeSnapshot(delta, null), /Missing city layout/);
  next.roads.push({ id: 300, a: { x: 0, y: 0 }, b: { x: 128, y: 0 } });
  const changed = encodeSnapshot(next, full.layoutKey);
  assert.ok(changed.state.roads);
  assert.notEqual(changed.layoutKey, full.layoutKey);
});
