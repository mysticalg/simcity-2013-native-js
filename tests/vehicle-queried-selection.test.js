import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeVehicleRouteQuery,nativeVehicleSelectQueriedRoute}from'../src/vehicle-route-query.js';import{nativeVehicleSelectRoute}from'../src/vehicle-route-selection.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-vehicle-queried-selection.json',import.meta.url)));
function execute(input,adapter=false){
 const events=[],randomState={word:input.seed},before=structuredClone(input),routeState={...input.context,costRecords:input.context.costs.map(rows=>rows.map(value=>({value})))};
 const predicates={
  hasNodeRecord(node){events.push({method:'hasNodeRecord',node});return input.hasNodeRecord;},
  nodePathPredicate(node,path){events.push({method:'nodePathPredicate',node,path});return input.nodePathPredicate;},
  isSpecialPath(path){events.push({method:'isSpecialPath',path});return input.isSpecialPath;}
 };
 const result=adapter?nativeVehicleSelectQueriedRoute({routeState,randomState,...predicates},input.request):nativeVehicleSelectRoute({randomState,...predicates,
  query(path,direction){events.push({method:'query',path,direction});return nativeVehicleRouteQuery(routeState,path,direction);},
  pathStateByte:path=>routeState.pathStates[path],pathNodeAt:(path,side)=>routeState.graph.paths[path].nodes[side],continuationCount:(path,side)=>routeState.continuationCounts[side][path]
 },input.request);
 assert.deepEqual(input,before,'route graph, context costs and caller request remain unchanged');return {result,randomWord:randomState.word,events};
}
test('512 complete original selections compose actual queries, graph walks and both random routines',()=>{assert.equal(source.queryRoutine,'0089eed0');assert.deepEqual(source.providerBoundaries,['006c79b0','006c79e0','006cb190']);assert.equal(source.cases.length,512);for(const[key,value]of Object.entries(source.coverage))assert.ok(value>0,`${key} covered in original executions`);for(const[index,row]of source.cases.entries())assert.deepEqual(execute(row.input),row.expected,`original queried selection ${index}`);});
test('the runtime queried-route adapter binds the same original fields and preserves all selection results',()=>{for(const[index,row]of source.cases.entries()){const expected={...row.expected,events:row.expected.events.filter(e=>e.method!=='query')};assert.deepEqual(execute(row.input,true),expected,`runtime queried-route adapter ${index}`);}});
test('manager predicate providers remain required instead of becoming permissive routing defaults',()=>{const input=source.cases[0].input,randomState={word:input.seed};assert.throws(()=>nativeVehicleSelectQueriedRoute({routeState:input.context,randomState},input.request),/providers required/);assert.equal(randomState.word,input.seed);});
