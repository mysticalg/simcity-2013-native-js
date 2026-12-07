import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeBuildUnitEntryFrame,nativeAssignUnitEntryFrame,nativeComposeUnitEntryFrames} from '../src/unit-entry-frame.js';
import {nativeGenerateUnitRoadConnector,nativeBuildConnectedUnitPathScene,nativeUnitGraphHasConnection} from '../src/unit-road-connector.js';
import {nativeUnitPathProperties,nativeBuildUnitPathGraph} from '../src/unit-path-loader.js';
import {nativeGraphConstruct,nativeGraphPathCurve} from '../src/graph-construction.js';
import {nativeGraphAddPoints} from '../src/graph-point-creation.js';
import {nativeGraphAddPolyline} from '../src/graph-polyline-creation.js';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),fixture=json('./fixtures/native-unit-road-connector.json');
const identity={flags:14,revision:0,scale:1,position:[0,0,0],axes:[1,0,0,0,1,0,0,0,1]},defaults={origin:[0,0,0],axes:identity.axes};
test('192 complete original placement inverse/unit-frame compositions preserve exact Float32 fields and revision effects',()=>{
 assert.equal(fixture.frameCases.length,192);
 for(const [index,row]of fixture.frameCases.entries())assert.deepEqual(nativeBuildUnitEntryFrame(row.input.placement,row.input.unitFrame,row.input.defaults),row.expected,`original entry frame ${index}`);
 const dest={...structuredClone(identity),revision:65535},source={...structuredClone(identity),position:[1,2,3]};nativeAssignUnitEntryFrame(dest,source);assert.equal(dest.revision,0);nativeAssignUnitEntryFrame(dest,source);assert.equal(dest.revision,0);
});
test('160 complete original generated connectors match source lookup, missing placement, curved-road edge, inverse frame, slope and graph dispatch',()=>{
 assert.equal(fixture.mathImport.name,'__libm_sse2_asin');assert.equal(fixture.connectorCases.length,160);const sizes=new Set();
 for(const [index,row]of fixture.connectorCases.entries()){
  const input=row.input,calls=[],unit={definitionId:1,placementKey:0x7777,frame:input.unitFrame};
  const result=nativeGenerateUnitRoadConnector({roadGraph:input.graph,frameDefaults:input.defaults},unit,{
   createPath(type,points,creation,side){calls.push(['create',type,points,creation,side]);sizes.add(points.length);return Array.from({length:points.length-1},(_,i)=>10+i);},finalizePath(path){calls.push(['finalize',path]);},
  },0x03106c2e,{
   connectionTypeForKey(key){calls.push(['connection',key]);return input.connectionType;},
   unitGeometryDefinition(index){calls.push(['definition',index]);return {width:input.width,depth:input.depth};},
   placementFrameForUnit(unit){calls.push(['definition',unit.definitionId],['placement',unit.placementKey]);return input.placementExists?input.placement:input.defaultPlacement;},
   nearestCurve(point,radius){calls.push(['nearest',point,radius]);return input.hit;},
   roadDefinitionForType(kind){calls.push(['roadDefinition',kind]);return {width:input.roadWidth};},
  });
  assert.deepEqual(calls,row.expected.calls,`original connector ${index}`);assert.equal(result.connectionType,input.connectionType);
 }
 assert.deepEqual([...sizes].sort(),[2,3]);
});
function originalHomeScene(){
 const source=json('../assets/traffic/unit-paths.json'),catalog=json('../assets/catalog.json'),asset=catalog.find(asset=>asset.id==='a39164d9-f2c144d4'),properties=nativeUnitPathProperties(source,source.assets[asset.id].visualResource),registry=new Map(Object.keys(source.pathDefinitions).map((id,index)=>[parseInt(id,16),index]));
 const roadGraph=nativeGraphConstruct(),points=nativeGraphAddPoints(roadGraph,[[0,-400,0],[0,100,0]]);nativeGraphAddPolyline(roadGraph,0,points);
 const authored=asset.placement[0],placement={flags:authored.flags,revision:0,scale:1,position:authored.matrix.slice(9,12),axes:authored.matrix.slice(0,9)};
 const world={...structuredClone(identity),position:[100,-200,8],axes:[0,1,0,-1,0,0,0,0,1]};nativeComposeUnitEntryFrames(world,placement);
 assert.deepEqual(placement.position,[-6,8,0]);
 const unit={definitionId:77,frame:world},rules=json('../assets/roads/traffic-runtime.json');
 const providers={connectionTypeForKey:key=>registry.get(key)??-1,unitGeometryDefinition:index=>{assert.equal(index,77);return {width:asset.size[0],depth:asset.size[1]};},placementFrameForUnit:()=>placement,roadDefinitionForType:kind=>{assert.equal(kind,0);return {width:rules.paths['82e62ca6'].definitionWidth};}};
 return {source,asset,properties,unit,providers,state:{roadGraph,frameDefaults:defaults}};
}
test('actual original low-density home receives its missing car entrance using the real nearest-road query and graph builder',()=>{
 const s=originalHomeScene(),authored=nativeBuildUnitPathGraph(s.properties,0xf44f784a,s.providers.connectionTypeForKey);
 assert.equal(nativeUnitGraphHasConnection(authored.graph,0x03106c2e,s.providers),false);const before=authored.graph.paths.length;
 const connected=nativeBuildConnectedUnitPathScene(s.properties,0xf44f784a,s.state,s.unit,0x03106c2e,s.providers);
 assert.equal(connected.generatedConnection,true);assert.equal(nativeUnitGraphHasConnection(connected.graph,0x03106c2e,s.providers),true);assert.equal(connected.graph.paths.length,before+2);
 const binding=connected.graph.pathBindings.at(-1),controls=nativeGraphPathCurve(connected.graph,binding.entryPath),start=controls[0];
 assert.ok(Math.abs(start[0]-6)<.01);assert.ok(Math.abs(start[1]-68)<.01);assert.equal(start[2],-8);
 assert.deepEqual(nativeGraphPathCurve(connected.graph,binding.exitPath)[3],[0,0,0]);
 assert.equal(connected.pathSamples.length,connected.graph.paths.length);assert.ok(connected.pathSamples.every(table=>table.length===10&&table.every(Number.isFinite)));
});
test('absent or empty authored data still receives the original generated connector, while an authored default is retained',()=>{
 const s=originalHomeScene();
 for(const props of [null,{get:()=>({type:9,flags:16,value:[]}),getOwned:()=>null}]){
  const scene=nativeBuildConnectedUnitPathScene(props,0xf44f784a,s.state,s.unit,0x03106c2e,s.providers);assert.ok([1,2].includes(scene.status));assert.equal(scene.generatedConnection,true);assert.equal(scene.graph.paths.length,2);
 }
 const home='2c59d37e-e5bc6ecd',properties=nativeUnitPathProperties(s.source,s.source.assets[home].visualResource);
 const scene=nativeBuildConnectedUnitPathScene(properties,0xf44f784a,s.state,s.unit,0x03106c2e,{connectionTypeForKey:s.providers.connectionTypeForKey,unitGeometryDefinition(){throw Error('Existing original entrance must not regenerate');}});
 assert.equal(scene.generatedConnection,false);assert.equal(scene.graph.paths.length,7);
 const wind='b5923139-a8a8d19e',windProperties=nativeUnitPathProperties(s.source,s.source.assets[wind].visualResource),retained=nativeBuildConnectedUnitPathScene(windProperties,0xf44f784a,s.state,s.unit,0x03106c2e,{connectionTypeForKey:s.providers.connectionTypeForKey});
 assert.equal(retained.generatedConnection,false);assert.equal(retained.graph.paths.length,3);
 assert.deepEqual(retained.graph,nativeBuildUnitPathGraph(windProperties,0xf44f784a,s.providers.connectionTypeForKey).graph);
});
