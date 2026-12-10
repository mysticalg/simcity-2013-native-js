import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NativeCarSinkRegistration} from '../src/car-sink-registration.js';
import {nativeGraphConstruct} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
import {nativeRegisterCarRoadTarget} from '../src/car-target-registration.js';
import {nativeBindRouteTargetStorage} from '../src/route-target-registration.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-car-sink-registration.json',import.meta.url)));
const hex=value=>value.toString(16).padStart(8,'0');
function sourceScene(input,trace){
 const nodes=input.curves.flatMap(curve=>[curve[0],curve[3]]);
 return {properties:{get(identity){trace.push(['keys',identity]);return input.properties[hex(identity)]??null;}},
  graph:{pathBindings:input.pathBindings,nodePositions:nodes,tangents:[],tangentCount:0,
   paths:input.curves.map((curve,index)=>({nodes:[index*2,index*2+1],tangents:[-1,-1]}))}};
}
test('160 complete original car sink callbacks retain scene filters, points, fallbacks and capacity distribution',()=>{
 assert.equal(fixture.cases.length,160);
 for(const [index,input] of fixture.cases.entries()){
  const trace=[],unit={definitionId:input.definitionId,instance2ac:input.instance,frame:structuredClone(input.frame)},
   core={targetPool:{size:input.targetSize,free:input.targetActive?[]:[input.targetIndex]},targetRecords:[]};
  core.targetRecords[input.targetIndex]={sinkIndex:input.sinkIndex,capacity:input.capacity};
  const targetPoints=new Map(input.existing.length?[[input.targetIndex,structuredClone(input.existing)]]:[]);
  let projected=0;
  const owner=new NativeCarSinkRegistration({core,targetPoints,defaultConnectionType:input.defaultType,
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
  assert.deepEqual({result,points:targetPoints.get(input.targetIndex)??[],trace},input.expected,`original car sink callback ${index}`);
 }
});

test('a genuine empty Unit path scene registers its Unit position into the shared city road target table',()=>{
 const graph=nativeGraphConstruct(),points=nativeGraphAddPoints(graph,[[0,0,0],[100,0,0]]);
 nativeGraphAddPolyline(graph,0,points);
 const core={targetPool:{size:1,free:[]},targetRecords:[{sinkIndex:0,capacity:17}]};
 const context={targetRadius84:30,allowedKinds:[1,0,0,0,0,0,0,0],totalCount:0,field34:0,continuationCounts:[[0],[0]]};
 nativeBindRouteTargetStorage(context);
 const unit={definitionId:0xe5b99030,instance2ac:0,frame:{flags:0,scale:1,position:[25,5,0],axes:[1,0,0,0,1,0,0,0,1]}};
 const emptyScene={properties:{get:()=>null},graph:nativeGraphConstruct()};
 emptyScene.graph.pathBindings=[];
 const refreshed=[];
 const owner=new NativeCarSinkRegistration({core,defaultConnectionType:0,
  routing:{registerTarget:(ctx,key,amount,record,providers)=>nativeRegisterCarRoadTarget({roadGraph:graph},key,amount,record,ctx,providers)},
  owners:{unitReference:()=>[0,0],unitForIndex:()=>unit,prepareUnitScene(){},resolveUnitSceneForUnit:()=>emptyScene,
   sinkForIndex:()=>({identity:123}),connectionTypeForKey:()=>-1,contextForSink:()=>context},
  projectionProviders:{refreshPath:path=>refreshed.push(path)}});
 assert.equal(owner.register(0,0,0,{}),true);
 assert.equal(context.totalCount,17);
 assert.equal(context.field34,1);
 assert.deepEqual(owner.targetPoints.get(0),[{path:0,directionByte:1,amount:0,position:[25,5,0]}]);
 assert.equal(context.directional[1][0].records.length,1);
 assert.equal(context.directional[1][0].records[0].key,0);
 assert.ok(Math.abs(context.directional[1][0].records[0].parameter-.25)<1e-6);
 assert.deepEqual(refreshed,[0]);
});
