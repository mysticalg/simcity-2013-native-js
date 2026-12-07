import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeAllocateCarActorStorage} from '../src/car-actor-allocation.js';
import {nativeConstructCarActor,nativeResetCarActor} from '../src/car-actor-state.js';
import {nativeVehicleInitializeRouteCache} from '../src/vehicle-route-cache.js';
import {nativeVehicleExtendCache} from '../src/vehicle-cache-extension.js';
import {nativeCarHasUsableRoute} from '../src/car-queue-preparation.js';
import {carActorSourceReference,carActorConstructorRouteOrigin,carActorResetRouteOrigin,commonAgentInitialDirection} from '../src/worker-runtime.js';

test('actual constructor and reset preserve explicitly unwritten allocation storage',()=>{
 const storage=nativeAllocateCarActorStorage(),actor=nativeConstructCarActor(storage,{sourceReference:carActorSourceReference,routeOrigin:carActorConstructorRouteOrigin});
 assert.equal(actor,storage);assert.deepEqual(actor.rows,Array.from({length:12},()=>[-1,null,null]));
 assert.deepEqual(actor.sourceReference,[0xffffffff,0xffffffff]);assert.deepEqual(commonAgentInitialDirection,[0,1,0]);
 assert.deepEqual(actor.curveSamples,Array(10).fill(null));for(const key of ['curve','inverse38'])assert.equal(Object.hasOwn(actor,key),false,key);
 assert.throws(()=>nativeCarHasUsableRoute(actor),/rows required/,'classification is read before path -1, so unknown cannot silently mean false');
 nativeResetCarActor(actor,{sourceReference:carActorSourceReference,routeOrigin:carActorResetRouteOrigin});
 assert.deepEqual(actor.rows,Array.from({length:12},()=>[-1,null,null]));
 assert.deepEqual(actor.curveSamples,Array(10).fill(null));for(const key of ['curve','inverse38'])assert.equal(Object.hasOwn(actor,key),false,key);
});

test('real initial-cache owner writes every row before unknown cache bytes can be read',()=>{
 const actor=nativeConstructCarActor(nativeAllocateCarActorStorage(),{sourceReference:carActorSourceReference,routeOrigin:carActorConstructorRouteOrigin}),common={sinkIndex:0},record={agentId:3,nextParameter:.25};
 let extensions=0;
 const context={handler:0x54abdf8c,getPathProperties:()=>null,getProperty:()=>{throw Error('absent properties');},pathNodeAt:()=>0,selectRoute:()=>({encoded:-1,controlBit:0}),classifyPath:()=>9,enterPath:()=>{},requiresCurveTransition:()=>false,transitionByte:()=>0};
 const result=nativeVehicleInitializeRouteCache(actor,common,record,0,0,1,{isActivePath:()=>true,getRouteContext:()=>({}),enterPath:()=>{},extendCache:(value,cursor,index,routeContext,row)=>{extensions++;nativeVehicleExtendCache(value,cursor,index,routeContext,row,context);}});
 assert.equal(result,false);assert.equal(extensions,1);assert.deepEqual(actor.rows,[[0,3,0],...Array.from({length:11},()=>[-1,3,0])]);assert.equal(nativeCarHasUsableRoute(actor),false);
});
