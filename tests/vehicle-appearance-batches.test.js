import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {OriginalVehicleAppearanceBatches} from '../src/vehicle-appearance-batches.js';
const json=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url))),catalog=json('assets/traffic/catalog.json'),models=catalog.models.map(row=>json('assets/traffic/'+row.file));
const scales={visibilityScale:1,lodScale:1},camera=[0,0,0],output=distance=>({frame:{flags:4,position:[distance,0,0]},matrix:new THREE.Matrix4().makeTranslation(distance,0,0).toArray(),paintByte:64,vehiclePredicate:true});
function setup(capacity=4){const materials=models.map(parts=>parts.map(()=>new THREE.MeshBasicMaterial()));let changes=0;const fleet=new OriginalVehicleAppearanceBatches(catalog,models,materials,capacity,()=>changes++);return{fleet,materials,changes:()=>changes,dispose:()=>{fleet.dispose();for(const parts of materials)for(const material of parts)material.dispose();}};}
const counts=fleet=>fleet.batches.map(batch=>batch.meshes[0].count);

test('owned original actor outputs move between genuine LOD meshes and disappear on retirement/culling',()=>{
 const s=setup(),{fleet}=s;
 assert.equal(fleet.update([output(10)],camera,scales),true);assert.deepEqual(counts(fleet),[1,0,0,0]);
 const version=fleet.batches[0].meshes[0].instanceMatrix.version,changes=s.changes();assert.equal(fleet.update([output(10)],camera,scales),false);assert.equal(s.changes(),changes);assert.equal(fleet.batches[0].meshes[0].instanceMatrix.version,version);
 fleet.update([output(600)],camera,scales);assert.deepEqual(counts(fleet),[0,0,1,0]);assert.equal(fleet.batches[2].meshes[0].instanceMatrix.array[12],600);assert.equal(fleet.batches[2].paint.array[0],Math.fround(64*0.003921568859368563));
 fleet.update([output(4000)],camera,scales);assert.deepEqual(counts(fleet),[0,0,0,0]);fleet.update([output(10)],camera,scales);fleet.update([],camera,scales);assert.deepEqual(counts(fleet),[0,0,0,0]);s.dispose();
});

test('missing matrix/paint/camera owners cannot partially move or remove an existing rendered actor',()=>{
 const s=setup(2),{fleet}=s;fleet.update([output(10)],camera,scales);const before=fleet.batches.map(batch=>[...batch.meshes[0].instanceMatrix.array]);
 for(const rows of [[output(600),{...output(10),paintByte:undefined}],[output(600),{...output(10),matrix:[]}],[output(10),output(20),output(30)]]){assert.throws(()=>fleet.update(rows,camera,scales));assert.deepEqual(counts(fleet),[1,0,0,0]);assert.deepEqual(fleet.batches.map(batch=>[...batch.meshes[0].instanceMatrix.array]),before);}
 assert.throws(()=>fleet.update([output(600)],camera),/scales/);assert.deepEqual(counts(fleet),[1,0,0,0]);s.dispose();
});

test('appearance batches own geometry while caller materials survive disposal',()=>{
 const s=setup(),materialEvents=[];for(const parts of s.materials)for(const material of parts)material.addEventListener('dispose',()=>materialEvents.push(true));s.fleet.dispose();s.fleet.dispose();assert.equal(materialEvents.length,0);assert.equal(s.fleet.group.children.length,0);assert.throws(()=>s.fleet.update([],camera,scales),/disposed/);for(const parts of s.materials)for(const material of parts)material.dispose();assert.equal(materialEvents.length,s.materials.flat().length);
});
