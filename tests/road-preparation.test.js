import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativePrepareRoadSearch,nativeRoadCurveSearch}from'../src/road-drawing-shapes.js';
const source=JSON.parse(readFileSync(new URL('./fixtures/native-road-preparation.json',import.meta.url)));
test('complete road preparation matches original retained geometry, intervals, bounds and partial ordering',()=>{assert.equal(source.cases.length,128);for(const[index,row]of source.cases.entries())assert.deepEqual(nativePrepareRoadSearch(row.controls,row.point,row.segmentIndices,row.tolerance,row.radius),row.expected,`original preparation ${index}`);});

test('original preparation and final refinement select the same road, source parameter and squared distance',()=>{for(const[index,row]of source.cases.entries())assert.deepEqual(nativeRoadCurveSearch(row.controls,row.point,row.segmentIndices,row.tolerance,row.radius),row.expectedHit,`complete curve search ${index}`);});
