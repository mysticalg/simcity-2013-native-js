import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url))),handler=json('../assets/rules/vehicle-handler-source.json');
test('lane selection, queue insertion and composed multi-road handoff retain the verified original call bindings',()=>{
 const handoff=handler.roadHandoff;
 for(const[file,key]of[['native-vehicle-lane-choice.json','laneChoice'],['native-vehicle-queue-insert.json','queueInsertion'],['native-vehicle-road-handoff.json','function'],['native-vehicle-multi-road-handoff.json','function']]){const fixture=json('./fixtures/'+file);assert.equal(fixture.sourceCodeSha256,handler.sourceCodeSha256);assert.equal(fixture.routine,handoff[key]);}
 assert.deepEqual(handoff.cache,{offset:0x9c,rows:12,rowBytes:4,pathWordBytes:2,transitionByteOffset:3});assert.equal(handoff.queueRecordBytes,20);assert.equal(handoff.callSites['0072e570'],handoff.laneChoice);assert.equal(handoff.callSites['0072e69a'],handoff.queueInsertion);assert.equal(handoff.callSites['0072e5df'],handoff.advanceFurther);assert.equal(handoff.callSites['0072ae5c'],handoff.queueInsertion);assert.equal(handoff.callSites['0072ad40'],handoff.cachedPathLookup);assert.equal(handoff.callSites['0072ade8'],handoff.curveTransition);
});
test('the route heap and cost propagation retain original context methods, record aliases and comparison constants',()=>{
 const heap=handler.routeCostHeap,cost=handler.routeCostUpdate,heapFixture=json('./fixtures/native-route-cost-heap.json'),fixture=json('./fixtures/native-route-cost-update.json');
 for(const source of[heapFixture,fixture])assert.equal(source.sourceCodeSha256,handler.sourceCodeSha256);
 for(const[key,binding]of Object.entries({down:'siftDown',up:'siftUp',pop:'pop',remove:'remove',change:'changePriority',insert:'insert'}))assert.equal(heapFixture.routines[key],heap[binding]);
 for(const[key,binding]of Object.entries({relaxRoutine:'relax',processRoutine:'process',refreshRoutine:'refreshPath',updateNodeRoutine:'updateNode',directionRoutine:'direction'}))assert.equal(fixture[key],cost[binding]);
 assert.equal(cost.recordStride,16);assert.equal(cost.valueOffset,8);assert.equal(cost.desiredOffset,12);assert.deepEqual(cost.costTableOffsets,[0xcc,0xdc]);assert.deepEqual(cost.costTableEndOffsets,[0xd0,0xe0]);assert.equal(cost.epsilon.value,Math.fround(.000001));assert.equal(cost.maximumCost.value,Math.fround(3.4028234663852886e38));assert.equal(cost.callSites['0089f4b7'],heap.pop);assert.equal(cost.callSites['0089f2ba'],heap.changePriority);assert.equal(cost.callSites['0089f2cd'],heap.remove);assert.equal(cost.callSites['0089f2ec'],heap.insert);
});
test('the recovered query is the original context virtual method and calls both original graph helpers',()=>{
 const query=handler.routeQuery,fixture=json('./fixtures/native-vehicle-route-query.json'),composed=json('./fixtures/native-vehicle-queried-selection.json');
 assert.equal(fixture.sourceCodeSha256,handler.sourceCodeSha256);assert.equal(composed.sourceCodeSha256,handler.sourceCodeSha256);assert.equal(query.function,fixture.routine);assert.equal(query.function,composed.queryRoutine);assert.equal(query.connectedPaths,fixture.connectedRoutine);assert.equal(query.pathRing,fixture.ringRoutine);assert.equal(query.methodOffset,handler.routeSelection.queryMethodOffset);
 assert.equal(query.contextVirtualTable,'00d26b3c');assert.equal(query.localCandidateCapacity,4);assert.equal(query.graph.pathRecordStride,0x1c);assert.deepEqual(query.graph.pathRingOffsets,[0x10,0x14]);assert.equal(query.context.allowedKindWords,8);assert.equal(query.context.kindLimit,256);assert.equal(query.context.costValueOffset,8);assert.equal(query.callSites['0089eefd'],query.connectedPaths);assert.equal(query.callSites['0060a2d1'],query.pathRing);
});
test('route selection retains both query sites, original cost sentinels and one shared random word',()=>{
 const selection=handler.routeSelection,fixture=json('./fixtures/native-vehicle-route-selection.json'),random=json('./fixtures/native-vehicle-route-random.json'),refill=json('./fixtures/native-vehicle-selected-refill.json');
 for(const source of[fixture,random,refill])assert.equal(source.sourceCodeSha256,handler.sourceCodeSha256);
 assert.equal(selection.function,fixture.routine);assert.equal(selection.function,refill.selectorRoutine);assert.equal(selection.random.fraction,random.fractionRoutine);assert.equal(selection.random.integer,random.integerRoutine);assert.equal(selection.random.sharedStateAddress,random.stateAddress);
 assert.equal(selection.queryMethodOffset,0x1c);assert.deepEqual(selection.queryCallSites,['0089c152','0089c6ae']);assert.equal(selection.maximumCandidates,8);assert.equal(selection.constants.blockedCost.value,Math.fround(3.4028234663852886e38));assert.equal(selection.constants.unusedWeight.value,999999);assert.equal(selection.constants.tieThreshold.value,50);
 assert.equal(selection.callSites['0089c36c'],selection.random.fraction);assert.equal(selection.callSites['0089c647'],selection.random.fraction);assert.equal(selection.callSites['0089c7f8'],selection.random.integer);assert.equal(selection.random.fractionSignedScale,2**-32);assert.equal(selection.random.fractionBias,.5);assert.equal(selection.random.fractionExclusiveUpperBound,1);
});
test('cache shift and extension retain original selector, property, entry and route-context bindings',()=>{
 const cache=handler.routeCache,shift=json('./fixtures/native-vehicle-route-cache.json'),extension=json('./fixtures/native-vehicle-cache-extension.json'),composed=json('./fixtures/native-vehicle-cache-refill.json');
 for(const fixture of[shift,extension,composed])assert.equal(fixture.sourceCodeSha256,handler.sourceCodeSha256);
 assert.equal(cache.shift,shift.routine);assert.equal(cache.shift,composed.routine);assert.equal(cache.extension,extension.routine);assert.equal(cache.extension,composed.extensionRoutine);assert.equal(handler.virtualTable.methods[cache.routeContextMethodOffset/4].function,cache.routeContext);
 assert.equal(cache.firstSearchRow,1);assert.equal(cache.rows,12);assert.equal(cache.controlByteOffset,0x1d4);assert.equal(cache.classificationByteOffset,2);assert.equal(cache.transitionByteOffset,3);assert.equal(cache.continuationProperty,'0db613dd');
 for(const[site,key]of[['00729840','extension'],['00728a65','variantValue'],['00728aef','selector'],['00728cec','selector'],['00728c18','entryState'],['00728d31','classification'],['00728d55','transitionByte']])assert.equal(cache.callSites[site],cache[key]);
});
