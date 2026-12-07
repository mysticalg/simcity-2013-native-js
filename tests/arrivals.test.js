import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ResourceBins} from '../src/bin-rules.js';
import {runUnitRule} from '../src/unit-rules.js';
const load=n=>readFileSync(new URL('../assets/rules/'+n,import.meta.url));
const arrivals=JSON.parse(load('arrivals.json')),destinations=JSON.parse(load('destinations.json'));
test('installed arrival graph resolves every registered delivery root and both branches through transport boundaries',()=>{
 assert.deepEqual(arrivals.source,destinations.departureSource);
 assert.equal(arrivals.bindingSha256,createHash('sha256').update(load('destinations.json')).digest('hex'));
 const roots=[...new Set(Object.values(destinations.bindings).flat().map(b=>b.rule))].sort();
 assert.deepEqual(arrivals.roots,roots);assert.equal(roots.length,22);assert.equal(Object.keys(arrivals.rules).length,215);assert.deepEqual(arrivals.externalRules,[]);
 const visited=new Set(),pending=[...roots],launches=[];
 while(pending.length){const id=pending.pop();if(['00000000','ffffffff'].includes(id)||visited.has(id))continue;visited.add(id);const rule=arrivals.rules[id];assert.ok(rule,id);assert.equal(rule.id,id);if(rule.transports.length){launches.push(id);continue;}pending.push(rule.onSuccessRule,rule.onFailRule);}
 assert.equal(visited.size,215);assert.deepEqual(launches.sort(),arrivals.transportBoundaries);assert.equal(launches.length,9);
});
test('original arrival resource leaf consumes only the registered bin and returns its native continuation',()=>{
 const rule=arrivals.rules.d05150c8,resource=1943516869;
 assert.deepEqual(rule.scopes.local,[{resource,input:1,output:0}]);
 const context={localFlags:0n,local:new ResourceBins([[resource,2,5],[123,4,9]])};
 const result=runUnitRule(rule,context);assert.equal(result.ok,true);assert.equal(result.applied,1);assert.equal(context.local.get(resource).amount,1);assert.equal(context.local.get(123).amount,4);assert.equal(result.nextRule,rule.onSuccessRule);
 context.local.get(resource).amount=0;assert.equal(runUnitRule(rule,context).ok,false);assert.equal(context.local.get(resource).amount,0);
});
test('arrival UI notification requires explicit receiver and selected-unit state, and retains the remaining delivery continuation',()=>{
 assert.equal(arrivals.rules.c76a1165.agentTests.length,0);
 assert.equal(arrivals.rules.c76a1165.successEvents[0].type,0x84);
 assert.equal(arrivals.rules.c76a1165.successEvents[0].flags,1);
 const context={localFlags:0n,local:new ResourceBins([[1943516869,2,5]])};
 assert.throws(()=>runUnitRule(arrivals.rules.c76a1165,context),/Missing native unit event receiver/);
 assert.equal(context.local.get(1943516869).amount,2);assert.equal(context.localFlags,0n);
 const received=[];context.emitEvent=event=>received.push(event);assert.throws(()=>runUnitRule(arrivals.rules.c76a1165,context),/unit-reference state/);
 context.uiEventState={suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null};
 const result=runUnitRule(arrivals.rules.c76a1165,context);assert.equal(result.ok,true);assert.equal(result.nextRule,'57ea9ae6');assert.deepEqual(received,[]);
 assert.equal(context.local.get(1943516869).amount,2,'notification alone does not complete the arrival resource transfer');
});
