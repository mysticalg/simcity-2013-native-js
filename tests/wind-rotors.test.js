import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {axisAnimate} from "../src/axis-animation.js";
const json=path=>JSON.parse(readFileSync(path));
const evidence=json("assets/animations/wind-turbine.json"),mesh=json("assets/models/c6f270e5.json")[0];

test("original rotor plus mast reproduce the native combined source vertices",()=>{
 const points=[];
 for(const m of [...json("assets/models/5dc95780.json"),mesh])
  for(let i=0;i<m.position.length;i+=3){const b=Buffer.alloc(12);for(let j=0;j<3;j++)b.writeFloatLE(m.position[i+j],j*4);points.push(b);}
 points.sort(Buffer.compare);
 assert.equal(createHash("sha256").update(Buffer.concat(points)).digest("hex"),evidence.assemblyFingerprint);
 assert.equal(mesh.position.length/3,1317);assert.equal(mesh.indices.length/3,966);
 assert.equal(mesh.axisAnim.length,1317*4);assert.equal(mesh.centerAngle.length,1317*4);
 const counts={};for(let i=0;i<mesh.axisAnim.length;i+=4){const key=mesh.axisAnim.slice(i,i+4).join(',');counts[key]=(counts[key]??0)+1;}
 assert.deepEqual(counts,{"127,127,127,0":572,"127,254,127,0":745});
 const glsl=readFileSync("assets/animations/axis-animation.glsl");
 assert.equal(createHash("sha256").update(glsl).digest("hex"),evidence.glslSha256);
});

test("native packed-axis math leaves static vertices fixed and rotates around its quantized pivot",()=>{
 const centre=[0,354,4033,268],pivot=centre.slice(0,3).map(v=>v/64),point=[1,pivot[1],pivot[2]];
 assert.deepEqual(axisAnimate(point,[127,127,127,0],[0,0,0,0],[9,0,0,0]),point);
 for(const phase of [0,.5,1,2,24]){
  const p=axisAnimate(point,[127,254,127,0],centre,[phase,0,0,0]),angle=268*(32/32768)*phase;
  assert.ok(Math.abs(p[0]-Math.cos(angle))<1e-12);
  assert.ok(Math.abs(p[1]-pivot[1])<1e-12);
  assert.ok(Math.abs(p[2]-(pivot[2]-Math.sin(angle)))<1e-12);
 }
 assert.throws(()=>axisAnimate(point,[127,254,127,5],centre,[0,0,0,0]),/channel/);
});

test("original bounded run clip retains its bytes, times and opaque flags",()=>{
 const fixture=readFileSync("tests/fixtures/wind-rotor-clip.bin");
 assert.equal(createHash("sha256").update(fixture).digest("hex"),evidence.clipPayload.sha256);
 const result=spawnSync(process.platform==="win32"?"python":"python3",["tests/rotor_clip_test.py"],{encoding:"utf8"});
 assert.equal(result.status,0,result.stderr);
 assert.equal(evidence.clipId,"2a72b9a8");assert.equal(evidence.clip.flags,1);
});
