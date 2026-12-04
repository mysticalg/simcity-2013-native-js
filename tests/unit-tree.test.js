import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeUnitTree} from '../src/unit-tree.js';
const load=f=>JSON.parse(readFileSync(new URL('../assets/rules/'+f,import.meta.url)));
const secondary=load('secondary-units.json'),resources=load('resource-init.json');
const plant='b5923139-a8a8d19e',turbine='d552c1f3-5dc95780';
test('installed wind plant creates its one declared turbine with independent bins and reciprocal connection',()=>{
 const before=JSON.stringify(secondary),{root,nodes}=createNativeUnitTree(secondary,resources,plant);
 assert.equal(nodes.length,2);const child=nodes[1];assert.equal(child.asset,turbine);assert.equal(child.parent,root.id);assert.deepEqual(root.children,[child]);assert.deepEqual(root.connected,[child]);assert.deepEqual(child.connected,[root]);assert.notEqual(child.local,root.local);
 assert.deepEqual(child.attachment.offset,[18.5,-69.75,0.33000001311302185]);assert.equal(child.attachment.angle,89.98999786376953);assert.equal(child.attachment.chance,1);assert.equal(child.attachment.connected,true);
 assert.equal(root.local.bins.size,161);assert.equal(child.local.bins.size,51);
 assert.equal(Object.hasOwn(root,'simulating'),false);assert.equal(Object.hasOwn(root,'localFlags'),false);
 assert.equal(JSON.stringify(secondary),before);
});
test('disconnect declaration preserves separate native inventories without inventing a road connection',()=>{
 const definition=structuredClone(secondary);definition.assets[plant].secondary[0].connected=false;
 const {nodes}=createNativeUnitTree(definition,resources,plant);assert.equal(nodes[0].connected.length,0);assert.equal(nodes[1].connected.length,0);assert.equal(nodes[0].children.length,1);
 const [resource,bin]=[...nodes[0].local.bins].find(([key])=>nodes[1].local.get(key));
 const old=nodes[1].local.get(resource).amount;bin.amount++;
 assert.equal(nodes[1].local.get(resource).amount,old);
});
test('unknown probabilistic children, cycles and tree limits fail explicitly',()=>{
 const chance=structuredClone(secondary);chance.assets[plant].secondary[0].chance=.5;assert.throws(()=>createNativeUnitTree(chance,resources,plant),/chance/);
 const cycle=structuredClone(secondary);cycle.assets[turbine].secondary=[{...cycle.assets[plant].secondary[0],unitId:'b5923139',key:[0xb5923139,0,0]}];assert.throws(()=>createNativeUnitTree(cycle,resources,plant),/Cyclic/);
 assert.throws(()=>createNativeUnitTree(secondary,resources,plant,{maxUnits:1}),/bound/);
});

test('secondary IDs from an unsupported group cannot alias a base-game component',()=>{
 const definition=structuredClone(secondary);definition.assets[plant].secondary[0].key[2]=0x61efc000;
 assert.throws(()=>createNativeUnitTree(definition,resources,plant),/key or group/);
});
