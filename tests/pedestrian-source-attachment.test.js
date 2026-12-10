import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeWorkerRoadRegistry,nativeWorkerUnitPathStyles}from'../src/native-worker-roads.js';
import{nativeBuildUnitPathGraph,nativeUnitPathProperties}from'../src/unit-path-loader.js';
import{nativeSetPedestrianDefaultConnection}from'../src/pedestrian-handler-configuration.js';
import{nativeConstructPedestrianActor}from'../src/pedestrian-actor-state.js';
import{nativeAttachPedestrianToSource}from'../src/pedestrian-source-attachment.js';
const json=path=>JSON.parse(readFileSync(path)),paths=json('assets/traffic/unit-paths.json'),logical=json('assets/rules/road-definition-properties.json'),effective=json('assets/traffic/worker-road-properties.json');
function setup(){
 const registration=nativeWorkerRoadRegistry(logical,effective),asset=paths.assets['2c59d37e-e5bc6ecd'],kind=registration.kindFor(0x418a18b1),scene=nativeBuildUnitPathGraph(nativeUnitPathProperties(paths,asset.visualResource),0,key=>registration.kindFor(key));
 // Actual installed authored geometry, initialized default and handler style, with explicit
 // controlled lifetime, placement and RNG. This tests the composed consumers;
 // the default key comes from748e90, not a geometry-based assumption.
 const roadStyles=nativeWorkerUnitPathStyles(registration,paths,Array(registration.mapping.identities.length).fill(null),0xe7565405),unit={definitionId:0x2c59d37e,instance2ac:0,properties:nativeUnitPathProperties(paths,asset.unitResource),frame:{flags:0,scale:1,position:[100,200,3],axes:[1,0,0,0,1,0,0,0,1]}},actor=nativeConstructPedestrianActor({}),common={entryIndex:0,sinkIndex:0,maxSpeed:Math.fround(1.2),queueIdentity:-1,position:[0,0,0],direction:[0,1,0]},state={actors:new Map([[7,actor]]),roadRandom:{word:12345},roadStyles,publicProfiles:[],unitPathState:{sourceStates:new Map(),defaultConnectionType:-1}};
 nativeSetPedestrianDefaultConnection(state.unitPathState,key=>registration.kindFor(key));
 const valid=reference=>reference[0]===4&&reference[1]===19,p={unitForIndex:index=>index===4?unit:null,unitForReference:reference=>valid(reference)?unit:null,unitReference:index=>{assert.equal(index,4);return[4,19];},unitReferenceIndex:reference=>valid(reference)?4:-1,resolveUnitScene:()=>scene,resolveUnitSceneForUnit:()=>scene,sinkForIndex:()=>({identity:0x57bd7523}),connectionTypeForKey:key=>registration.kindFor(key),getCommon:id=>id===7?common:null,definitionCount:()=>registration.mapping.identities.length,definitionForKind:index=>registration.registry.definitions[index]};
 return{scene,state,common,actor,unit,kind,p};
}
test('real installed home walker paths compose source geometry, canonical queue, speed and initial world pose',()=>{
 const{scene,state,common,actor,kind,p}=setup();assert.equal(scene.status,0);assert.equal(nativeAttachPedestrianToSource(state,common,7,4,-1,1,true,true,p),true);
 assert.equal(kind,30);assert.equal(actor.field158,1);assert.equal(common.queueIdentity,5);assert.equal(actor.encodedPath88,common.queueIdentity);assert.deepEqual(actor.sourceReference,[4,19]);assert.equal(actor.sourceDefinition48,0x2c59d37e);
 assert.deepEqual(actor.curve04[0],scene.graph.nodePositions[scene.graph.paths[2].nodes[0]]);assert.deepEqual(actor.curve04[3],scene.graph.nodePositions[scene.graph.paths[2].nodes[1]]);
 const source=state.unitPathState.sourceStates.get(4),record=source.pathRows[2].queues[1][0];assert.deepEqual(record,[0x3f800000,0x3f800000,0x3f000000,0x3f000000,7]);assert.equal(source.pathRows[1].ownerType,kind);assert.equal(source.pathRows[2].ownerType,kind);assert.deepEqual(source.waiting,[]);
 assert.deepEqual(common.position,[99.98127746582031,215.80471801757812,4.329999923706055]);assert.deepEqual(common.direction,[0.011617004871368408,-2.878326416015625,-0.0019969940185546875]);assert.equal(actor.velocity78,-0.7586784362792969);assert.equal(actor.maxSpeed144,-actor.velocity78);assert.equal(actor.field140,20);assert.equal(actor.field13c,.25);assert.equal(state.roadRandom.word,2778519462);
});
test('absent original source scene produces no queue, speed or pose',()=>{
 const{state,common,actor,p}=setup();p.resolveUnitScene=()=>null;const before=structuredClone({common,actor,random:state.roadRandom});assert.equal(nativeAttachPedestrianToSource(state,common,7,4,-1,1,true,true,p),false);assert.equal(state.unitPathState.sourceStates.size,0);assert.deepEqual(common,before.common);assert.equal(actor.maxSpeed144,before.actor.maxSpeed144);assert.deepEqual(state.roadRandom,before.random);
});
test('initial private pose needs both native booleans; source notification remains source-owned',()=>{
 const{state,common,actor,p}=setup();assert.equal(nativeAttachPedestrianToSource(state,common,7,4,99,1,true,false,p),true);assert.equal(actor.target44,99);assert.deepEqual(common.position,[0,0,0]);assert.ok(actor.maxSpeed144>0);assert.equal(state.unitPathState.sourceStates.get(4).pathRows[2].queues[1][0][4],7);
});



