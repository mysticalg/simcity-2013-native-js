import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{nativeAdmitPedestrianToRoad}from'../src/pedestrian-public-admission.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-pedestrian-public-admission.json',import.meta.url)));
test('256 whole public walker admissions preserve style bounds, native queue order, lane RNG, headings and final actor call',()=>{
 assert.equal(fixture.cases.length,256);let admitted=0;
 for(const[index,{input:r,expected}]of fixture.cases.entries()){
  const context={allowedKinds:[1,0,0,0,0,0,0,0]},primary=[];primary[r.path]={styleIndex:r.styleIndex,queues:structuredClone(r.queues)};const common={sinkIndex:2,position:r.position,direction:[...r.direction],queueIdentity:13},random={word:r.randomWord},initialized=[],queries=[];
  const result=nativeAdmitPedestrianToRoad({primary,roadStyles:r.styles,roadGraph:{},identity30:r.identity30,radiusCC:r.radiusCC,radiusD0:r.radiusD0,leftHandTraffic:r.leftHandTraffic,laneRandom:random},common,7,r.spawn,{
   contextForSink:(sink,create)=>{assert.deepEqual([sink,create],[2,true]);return r.context?context:null;},nearestCurve(position,radius,mask){queries.push({position,radius,mask});return r.hit?{segmentIndex:r.path,parameter:r.parameter}:null;},pathCurve:()=>r.curve,
   chooseDirection:(actual,id,path)=>{assert.equal(actual,context);assert.deepEqual([id,path],[7,r.path]);return r.chosenDirection;},transactionReference:()=>({slot:7,stamp:19}),resolveTransactionReference:()=>r.valid?7:-1,initializePublic:(id,queueIndex)=>initialized.push([id,queueIndex]),
  });
  admitted+=Number(result);assert.deepEqual({result,queueIdentity:common.queueIdentity,direction:common.direction,queues:primary[r.path].queues,randomWord:random.word,initialized,queries},expected,`original public admission ${index}`);
 }assert.ok(admitted>0);
});
