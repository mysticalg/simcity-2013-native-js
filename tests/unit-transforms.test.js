import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Matrix4, Vector3 } from "three";
import { secondaryVisuals, unitPlacementMatrix } from "../src/unit-transforms.js";
const catalog = JSON.parse(readFileSync("assets/catalog.json"));
const runtime = JSON.parse(readFileSync("assets/rules/secondary-runtime.json"));
const plant = catalog.find(a => a.category === "power");

test("native wind attachment composes parent placement before its authored relative pose", () => {
  const raw = readFileSync("assets/rules/secondary-units.json");
  assert.equal(runtime.sourceSha256, createHash("sha256").update(raw).digest("hex"));
  const row = JSON.parse(raw).assets[plant.id].secondary[0];
  const [child] = secondaryVisuals(plant,catalog,runtime);
  const relative = runtime.assets[plant.id][0];
  assert.deepEqual(relative.offset,row.offset);
  assert.equal(relative.angle,row.angle);
  assert.equal(child.asset,"d552c1f3-5dc95780");
  assert.equal(child.connected,true);
  const matrix = new Matrix4().fromArray(child.matrix);
  const origin = new Vector3().applyMatrix4(matrix);
  assert.deepEqual(origin.toArray(),[22.5,-23.75,0.33000001311302185]);
  const axis = new Vector3(1,0,0).transformDirection(matrix);
  assert.ok(Math.abs(axis.x - Math.cos(row.angle*Math.PI/180)) < 1e-12);
  assert.ok(axis.y > .9999999);
  for (const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]) {
    const world = new Matrix4().makeRotationZ(angle).setPosition(100,200,10);
    const p = origin.clone().applyMatrix4(world);
    assert.ok(Math.abs(p.x-(100+22.5*Math.cos(angle)+23.75*Math.sin(angle)))<1e-10);
    assert.ok(Math.abs(p.y-(200+22.5*Math.sin(angle)-23.75*Math.cos(angle)))<1e-10);
  }
});

test("native placement flattens yaw and ignores declared uniform scale", () => {
  const asset = { placement:[{ unknown:5, matrix:[1,0,.2,0,1,.3,.4,.5,.6,4,46,2] }] };
  assert.deepEqual(new Vector3(1,2,3).applyMatrix4(unitPlacementMatrix(asset)).toArray(),[5,48,5]);
});

test("secondary visuals reject cycles and unsupported probabilistic transforms", () => {
  for (const change of [r => r.assets[plant.id][0].chance=.5,
    r => r.assets[plant.id][0].offset=null,
    r => r.assets[plant.id][0].rotation=[0,0,0],
    r => r.assets[plant.id][0].asset=plant.id]) {
    const bad=structuredClone(runtime);change(bad);
    assert.throws(()=>secondaryVisuals(plant,catalog,bad));
  }
  for (const asset of catalog.filter(a=>!runtime.assets[a.id]))
    assert.deepEqual(secondaryVisuals(asset,catalog,runtime),[]);
});
