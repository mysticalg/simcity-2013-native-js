import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativePedestrianAgentTest} from '../src/pedestrian-agent-tests.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-agent-test.json',import.meta.url)));
test('256 whole original walker tests use actual graph endpoint costs, range boundaries and exact projection-query counts',()=>{
 assert.equal(fixture.cases.length,256);
 for(const row of fixture.cases){const nodeCosts=Array.from({length:6},()=>({value:123456}));row.endpoints.forEach((node,index)=>nodeCosts[node].value=row.costs[index]);const context={totalCount:row.totalCount,nodeCosts},unit={slot:7,stamp:19},graph={paths:[{nodes:[0,1]},{nodes:row.endpoints}]};let queried=0;
  const actual=nativePedestrianAgentTest({typeId:0x1bb6f93b,range:row.range},unit,{graph,contextForSink:id=>{assert.equal(id,0x1bb6f93b);return row.contextExists?context:null;},attachSource:(actual,source)=>{assert.equal(actual,context);assert.equal(source,unit);queried++;return row.attached?1:null;}});assert.equal(actual,row.allowed,JSON.stringify(row));assert.equal(queried,row.attachmentQueries);
 }
});
test('Vehicle directional costs cannot silently become pedestrian endpoint route costs',()=>{
 const input={typeId:0x1bb6f93b,range:[400,1000]},context={totalCount:2,costRecords:[[{value:500}],[{value:500}]]};assert.throws(()=>nativePedestrianAgentTest(input,{}, {contextForSink:()=>context,attachSource:()=>0,graph:{paths:[{nodes:[0,1]}]}}),/POINT cost/);
});
