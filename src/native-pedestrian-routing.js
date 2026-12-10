import {nativePedestrianRouteContextConstruct,nativeConfigurePedestrianRouteContext,nativeResizePedestrianRouteTables} from './pedestrian-route-context.js';
import {nativePedestrianAgentTest} from './pedestrian-agent-tests.js';
import {nativePreparePedestrianRouteWeights} from './pedestrian-route-weights.js';
import {nativeRoadFamilyMask} from './road-connection-mask.js';
import {nativeRegisterPedestrianRoadTarget}from'./pedestrian-target-registration.js';
import {nativeProcessPedestrianPointCosts,nativeRemovePedestrianRouteTarget}from'./pedestrian-point-routing.js';
const f=Math.fround,word=value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff;
const maskWord=value=>Number.isInteger(value)&&value>=-0x80000000&&value<=0xffffffff;
function scalar(properties,identity,type,fallback){
 const property=properties.get(identity);if(property===null||property.type!==type)return fallback;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original pedestrian property storage required');const value=property.flags&0x30?property.value?.[0]:property.value;
 if(type===32){if(!Array.isArray(value)||value.length!==3||!value.every(word))throw Error('Original pedestrian road-family Key required');return value;}
 if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original pedestrian route Float required');return f(value);
}

//Actual lazy749B30 owner over the SAME physical City graph, with its own
//point shortest-path contexts and walker length-weight vectors. Public graph
//refresh owns those vector sizes; this initializer never borrows Vehicle
//congestion weights or invents reachable endpoint costs/target capacities.
export class NativePedestrianRouting{
 constructor({graph,pathWeights,registration,registry,configuration,sinkForIndex,sourceProjection}){
  if(!Array.isArray(graph?.paths)||!Array.isArray(graph.pointSlots)||!Array.isArray(graph.pathSlots)||!Array.isArray(pathWeights)||pathWeights.length!==2||!pathWeights.every(rows=>Array.isArray(rows)&&rows.length===graph.pathSlots.length)||!registration?.registry||!Array.isArray(registry?.mapping?.sinks)||typeof configuration?.get!=='function'||typeof sinkForIndex!=='function'||typeof sourceProjection!=='function')throw Error('Actual pedestrian graph, owned weight vectors, registries, properties and source projection required');
  Object.assign(this,{graph,pathWeights,registration,registry,configuration,sinkForIndex,sourceProjection});this.contexts=[];this.sinkContexts=new Map();
  //8414A0 calls walker+130=736F40, whose literal original Key isE0CD3122.
  this.defaultMask=nativeRoadFamilyMask(registration.registry,0xe0cd3122);
  //841324..35E sets+CC to actualCF850C=2 then reads the global Float.
  //Unlike the Vehicle constructor,748E90 performs no play-area scaling.
  this.defaultSearchRadius=scalar(configuration,0x0a45647a,13,2);
 }
 prepare(){nativePreparePedestrianRouteWeights(this,this.graph);}
 registerTarget(context,key,amount,point,providers){if(!this.contexts.includes(context))throw Error('Actual owned pedestrian target context required');return nativeRegisterPedestrianRoadTarget({roadGraph:this.graph,identity30:0xe7565405},key,amount,point,context,providers);}
 removeTarget(context,path,key,amount){if(!this.contexts.includes(context))throw Error('Actual owned pedestrian target context required');return nativeRemovePedestrianRouteTarget(context,path,key,amount);}
 processContext(context,budget){if(!this.contexts.includes(context))throw Error('Actual owned pedestrian process context required');nativeProcessPedestrianPointCosts(context,budget);}
 contextForSink(sink,create){
  if(!Number.isInteger(sink)||sink<0||sink>=this.registry.mapping.sinks.length)return null;
  if(this.sinkContexts.has(sink))return this.sinkContexts.get(sink);if(!create)return null;
  const definition=this.registry.sinkDefinition(sink),view=this.sinkForIndex(sink),visual=view?.properties;
  if(typeof visual?.get!=='function'||typeof view.logicalProperties?.get!=='function'||!Array.isArray(definition.rawC)||definition.rawC.length!==8||!definition.rawC.every(maskWord))throw Error('Actual pedestrian sink property owners and finalized mask required');
  const family=scalar(visual,0x0d64c2a7,32,null),base=family===null?this.defaultMask:nativeRoadFamilyMask(this.registration.registry,family[0]),mask=base.map((value,index)=>(value&definition.rawC[index])>>>0);
  const context=nativePedestrianRouteContextConstruct();nativeConfigurePedestrianRouteContext(context,{graph:this.graph,pathWeights:this.pathWeights,allowedKinds:mask},this.configuration);nativeResizePedestrianRouteTables(context,this.graph);
  context.targetRadius84=scalar(view.logicalProperties,0x0a45647a,13,this.defaultSearchRadius);
  Object.defineProperty(context,'capacity30',{get:()=>context.totalCount});this.contexts.push(context);this.sinkContexts.set(sink,context);return context;
 }
 attachSource(context,unit){if(!this.contexts.includes(context)||context.graph!==this.graph)throw Error('Actual owned pedestrian point context required');const hit=this.sourceProjection(context,unit);return hit===null?null:hit.path;}
 canReach(rule,unit){
  if(rule?.handlerId!==0xe7565405||!Array.isArray(rule.raw)||rule.raw.length!==36||rule.raw[32]!==rule.agentTests?.length||(rule.raw[1]&0x40000000))throw Error('Original ordinary Pedestrian agent-test dispatch required');
  return rule.agentTests.some(test=>nativePedestrianAgentTest(test,unit,{graph:this.graph,contextForSink:identity=>this.contextForSink(this.registry.sinkIndex(identity),true),attachSource:(context,source)=>this.attachSource(context,source)}));
 }
}
