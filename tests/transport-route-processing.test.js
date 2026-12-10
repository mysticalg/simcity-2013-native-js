import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{nativeProcessTransportRouteContexts}from'../src/transport-route-processing.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/native-transport-route-processing.json'));
test('shared context processing matches80 whole83b630 passes including updated-byte skips, full wraps and budget2',()=>{
 assert.equal(fixture.cases.length,80);
 for(const row of fixture.cases){const contexts=row.flags.map((updated88,id)=>({updated88,id})),state={contextCursor:row.cursor},trace=[];
  nativeProcessTransportRouteContexts(state,{nextContext:state=>{if(!contexts.length)return null;const context=contexts[state.contextCursor];state.contextCursor=(state.contextCursor+1)%contexts.length;return context;},refreshContext:context=>trace.push(['refresh',context.id]),processContext:(context,budget)=>trace.push(['process',context.id,budget])});
  assert.deepEqual(trace,row.trace);assert.equal(state.contextCursor,row.nextCursor);assert.deepEqual(contexts.map(context=>context.updated88),row.nextFlags);
 }
});
