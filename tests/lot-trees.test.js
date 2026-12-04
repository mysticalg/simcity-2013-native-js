import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Vector3} from "three";
import {treeInstances,treeSlotMatrix} from "../src/tree-transforms.js";
import {initializeResourceBins} from "../src/resource-init.js";
const json=path=>JSON.parse(readFileSync(path));
const definitions=json("assets/props/trees/catalog.json"),runtime=json("assets/props/trees/runtime.json"),catalog=json("assets/catalog.json");

test("original utility tree slots retain full native bins and fixed impostor source parts",()=>{
 const init=readFileSync("assets/rules/resource-init.json");
 assert.equal(definitions.resourceInitSha256,createHash("sha256").update(init).digest("hex"));
 const resourceDefinitions=JSON.parse(init);
 const expected={"14984c68":[3,"89d658df"],"14984c69":[2,"1113b131"],"14984c6a":[1,"c2fbd178"],"14984c6b":[0,"4df43690"]};
 assert.equal(Object.keys(runtime.assets).length,7);
 for(const [id,groups] of Object.entries(runtime.assets)){
  const {bins}=initializeResourceBins(resourceDefinitions.assets[id]);
  for(const group of groups){
   assert.deepEqual(group.initialBin,bins.get(parseInt(group.resource,16)));
   assert.deepEqual([group.part,group.model],expected[group.resource]);
   assert.equal(group.initialBin.amount,10);assert.equal(group.initialBin.capacity,10);
   assert.equal(group.slots.length,group.transforms.length);
  }
 }
 for(const [id,counts] of Object.entries({"4df43690":[732,370],"1113b131":[2935,1774],"89d658df":[2651,1646]})){
  const mesh=json("assets/"+runtime.models[id].mesh),png=readFileSync("assets/"+runtime.models[id].texture);
  assert.deepEqual([mesh.position.length/3,mesh.indices.length/3],counts);
  assert.ok(Math.min(...mesh.uv.filter((v,i)=>i%2===1))<0,"Original negative V coordinates must be preserved");
  assert.equal(mesh.uv.length/2,counts[0]);assert.ok(mesh.indices.every(i=>i>=0&&i<counts[0]));
  assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),512);
  assert.equal(png[25],6,"Original diffuse retains an alpha channel");
 }
});

test("tree slots compose original scale and unit placement and clear on demolition",()=>{
 const plant=catalog.find(a=>a.category==="power"),water=catalog.find(a=>a.category==="water");
 const city={lots:[plant,water].map((a,i)=>({asset:a.id,grown:true,x:i*200,y:0,angle:i*Math.PI/2})),asset:lot=>catalog.find(a=>a.id===lot.asset)};
 const trees=treeInstances(city,runtime,{height:()=>10});
 assert.equal([...trees.values()].reduce((n,rows)=>n+rows.length,0),10);
 const first=runtime.assets[plant.id][0].transforms[0],p=new Vector3().applyMatrix4(treeSlotMatrix(first));
 const world=new Vector3().applyMatrix4(trees.get("1113b131")[0]);
 assert.ok(Math.abs(world.x-(p.x+4))<1e-9);assert.ok(Math.abs(world.y-(p.y+46))<1e-9);
 assert.ok(Math.abs(world.z-(p.z+10.15))<1e-9);
 const axis=new Vector3(1,0,0).applyMatrix4(treeSlotMatrix(first)).sub(p);
 assert.ok(Math.abs(axis.length()-first.unknown)<1e-6);
 city.lots=[];assert.equal(treeInstances(city,runtime).size,0);
});
