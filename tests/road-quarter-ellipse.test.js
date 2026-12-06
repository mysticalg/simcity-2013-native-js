import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeQuarterEllipseSamples}from'../src/road-quarter-ellipse.js';
const source=JSON.parse(readFileSync('tests/fixtures/native-quarter-ellipse.json'));
test('quarter ellipse sampling matches 504 original executions under explicitly derived angular inputs',()=>{assert.equal(source.cases.length,504);for(const[i,row]of source.cases.entries())assert.deepEqual(nativeQuarterEllipseSamples(row.start,row.tangent,row.end,source.angles,p=>p),row.points,'ellipse case '+i);});
