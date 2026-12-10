import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativePedestrianSinkRegistration} from '../src/pedestrian-sink-registration.js';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-sink-registration.json',import.meta.url)));
const hex=value=>value.toString(16).padStart(8,'0');
function sourceScene(input,trace){
 const nodes=input.curves.flatMap(curve=>[curve[0],curve[3]]);
 return {properties:{get(identity){trace.push(['keys',identity]);return input.properties[hex(identity)]??null;}},
  graph:{pathBindings:input.pathBindings,nodePositions:nodes,tangents:[],tangentCount:0,
   paths:input.curves.map((curve,index)=>({nodes:[index*2,index*2+1],tangents:[-1,-1]}))}};
}
test('160 complete original walker sink callbacks retain scene filters, points, fallbacks and capacity distribution',()=>{
 assert.equal(fixture.cases.length,160);
 for(const [index,input] of fixture.cases.entries()){
  const trace=[],unit={definitionId:input.definitionId,instance2ac:input.instance,frame:structuredClone(input.frame)},
   core={targetPool:{size:input.targetSize,free:input.targetActive?[]:[input.targetIndex]},targetRecords:[]};
  core.targetRecords[input.targetIndex]={sinkIndex:input.sinkIndex,capacity:input.capacity};
  const targetPoints=new Map(input.existing.length?[[input.targetIndex,structuredClone(input.existing)]]:[]);
  let projected=0;
  const owner=new NativePedestrianSinkRegistration({core,targetPoints,defaultConnectionType:input.defaultType,
   routing:{registerTarget(context,key,amount,record){
    trace.push(['project',key,amount,structuredClone(record),projected]);
    return input.projection[projected++%input.projection.length];
   }},owners:{
    unitReference(id){trace.push(['reference',id]);return input.reference.every(n=>n===0xffffffff)?null:input.reference;},
    unitForIndex:id=>unit,
    prepareUnitScene(value,key){assert.equal(value,unit);trace.push(['prepare',key]);},
    resolveUnitSceneForUnit(value,reference){
     assert.equal(value,unit);assert.equal(reference,input.reference);
     trace.push(['scene',value.definitionId,value.instance2ac]);return input.scene?sourceScene(input,trace):null;
    },
    sinkForIndex:index=>({identity:input.sinkIdentity}),
    connectionTypeForKey(key){trace.push(['connection',key]);return input.connectionTypes[key]??-1;},
    contextForSink(sinkIndex,create){trace.push(['context',sinkIndex,Number(create)]);return input.context?{}:null;}
   }});
  const result=owner.register(input.targetIndex,input.unitIndex,input.bindingIndex,{});
  assert.deepEqual({result,points:targetPoints.get(input.targetIndex)??[],trace},input.expected,`original walker sink callback ${index}`);
 }
});
