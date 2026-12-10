import {ResourceBins} from './bin-rules.js';
import {initializeResourceBins} from './resource-init.js';
import {NativeUnitPool} from './native-unit-pool.js';
import {nativeCorePeriodsFromClock} from './native-core-periods.js';
import {nativeUnitRuleClockStorage,nativeInitializeUnitRuleClock} from './unit-rule-clock.js';
import {specializeRuleSchedule} from './rule-schedule.js';
import {nativeInitialUnitRuleCountCache} from './unit-rule-count-cache.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,int=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,slot=n=>int(n)&&n>=0;
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Number.isFinite(Math.fround(x)));
const flags=value=>{if(typeof value!=='bigint'||value<0n||value>0xffffffffffffffffn)throw Error('Original hidden Unit flags required');return value.toString(16).padStart(16,'0');};
function transform(value){if(!value||!Number.isInteger(value.flags)||value.flags<0||value.flags>65535||!Number.isInteger(value.revision)||value.revision<0||value.revision>65535||!vector(value.position,3)||!vector(value.basis,9)||!Number.isFinite(value.scale)||!Number.isFinite(Math.fround(value.scale)))throw Error('Original hidden Unit transform required');return{flags:value.flags,revision:value.revision,position:value.position.map(Math.fround),basis:value.basis.map(Math.fround),scale:Math.fround(value.scale)};}
function byteState(value){if(!value||['64','65','66','67'].some(key=>!Number.isInteger(value[key])||value[key]<0||value[key]>255))throw Error('Original hidden Unit state bytes required');return Object.fromEntries(['64','65','66','67'].map(key=>[key,value[key]]));}

//Non-rendered original Units share the SAME generation pool as city lots.
//Bootstrap load reserves every original slot, including currently unported
//Units, and restores selected marker state without invoking OnCreate.
export class NativeHiddenUnits{
 constructor(definitions,pool,siteKey,clock){
  const site=definitions?.sites?.find(row=>row.key===siteKey);
  if(definitions?.format!==1||!site||!(pool instanceof NativeUnitPool)||typeof site.source?.decompressedSha256!=='string')throw Error('Original regional Unit definitions, site and shared Unit pool required');
  this.definitions=definitions;this.pool=pool;this.site=site;this.clock=clock;this.records=new Map();this.nextUid=site.nextUid;
 }
 profile(key){const value=this.definitions.assets[key],resources=this.definitions.resourceDefinitions?.assets[key];if(!value||!resources||resources.unit!==value.unit||!Array.isArray(value.secondaryKeys)||value.secondaryKeys.length)throw Error('Original supported hidden Unit declaration required');return{value,resources};}
 makeRecord(data,pool=this.pool){
  const{value:profile,resources}=this.profile(data.definition),reference=data.runtime?.reference;
  if(!slot(reference?.slot)||!word(reference.stamp)||pool.resolve(reference)<0||!word(data.uid)||!int(data.zoneIndex)||!int(data.boundTransaction)||data.boundTransaction< -1||!word(data.graphicsGroup)||!word(data.runtime.creationTick)||!word(data.runtime.propertySelector)||!['restored','creating','created'].includes(data.runtime.phase)||!vector(data.normalizedPosition,2)||typeof data.flags!=='string'||!/^[0-9a-f]{16}$/.test(data.flags)||!Array.isArray(data.bins)||data.bins.length>65536||!Array.isArray(data.clocks)||data.clocks.length!==profile.periodic.length)throw Error('Original stamped hidden Unit state required');
  const local=new ResourceBins([],{allowOverCapacity:true}),seen=new Set();
  for(const row of data.bins){if(!Array.isArray(row)||row.length!==3||!word(row[0])||seen.has(row[0]))throw Error('Invalid hidden Unit resource snapshot');seen.add(row[0]);local.set(...row);}
  const clocks=data.clocks.map((row,i)=>{if(row?.rule!==profile.periodic[i].rule||!Array.isArray(row.clock)||row.clock.length!==7||!row.clock.every(int))throw Error('Invalid hidden Unit periodic clock');return{rule:row.rule,clock:[...row.clock]};});
  let countCache,ruleInstances;
  if(data.ruleInstances!==undefined||data.countCache!==undefined){
   ruleInstances=data.ruleInstances??profile.periodic.map(row=>row.rule);
   if(!Array.isArray(ruleInstances)||ruleInstances.length<profile.periodic.length||ruleInstances.length>65536||ruleInstances.some((id,i)=>typeof id!=='string'||!this.definitions.rules[id]||i<profile.periodic.length&&id!==profile.periodic[i].rule))throw Error('Invalid hidden Unit rule instances/count cache');
  }
  if(data.countCache!==undefined){
   if(!Array.isArray(data.countCache)||data.countCache.length!==ruleInstances.length||data.countCache.some(row=>!Array.isArray(row)||row.length!==3||!row.every(int)))throw Error('Invalid hidden Unit periodic count cache');
   countCache=data.countCache.map(row=>[...row]);
  }
  const root={id:0,asset:data.definition,unitId:profile.unit,parent:null,attachment:null,local,localFlags:BigInt('0x'+data.flags),children:[],connected:[],runtime:structuredClone(data.runtime)};
  return{definition:data.definition,asset:data.definition,uid:data.uid,zoneIndex:data.zoneIndex,boundTransaction:data.boundTransaction,graphicsGroup:data.graphicsGroup,normalizedPosition:data.normalizedPosition.map(Math.fround),transform:transform(data.transform),bytes:byteState(data.bytes),clocks,...(countCache===undefined?{}:{countCache}),...(ruleInstances===undefined?{}:{ruleInstances:[...ruleInstances]}),root,nodes:[root]};
 }
 initializeClocks(profile,createdTick,currentTick){
  const periods=nativeCorePeriodsFromClock(this.clock);
  return profile.periodic.map(binding=>{const rule=this.definitions.rules[binding.rule];if(!rule)throw Error('Missing original hidden Unit registration');const schedule=specializeRuleSchedule({...rule,propertyOperations:rule.propertyOperations.filter(op=>op.opId===0)},profile.floatProperties).schedule,clock=nativeUnitRuleClockStorage();nativeInitializeUnitRuleClock(clock,schedule,{createdTick,getTick:()=>currentTick,resolvePeriod:key=>periods.keys.indexOf(key)});return{rule:binding.rule,clock};});
 }
 addFresh(definition,{reference,uid,creationTick,currentTick,transform,normalizedPosition,zoneIndex,graphicsGroup,propertySelector,boundTransaction}){
  if(!reference||reference.slot<this.site.maxSlots||this.records.has(reference.slot)||!word(currentTick))throw Error('New owned hidden Unit slot and current core tick required');
  const {value:profile,resources}=this.profile(definition),bins=initializeResourceBins(resources).bins;
  const record=this.makeRecord({definition,uid,zoneIndex,graphicsGroup,boundTransaction,normalizedPosition,transform,bytes:profile.initialBytes,flags:flags(BigInt(profile.initialFlagsWords[0])|(BigInt(profile.initialFlagsWords[1])<<32n)),bins:[...bins.bins].map(([id,row])=>[id,row.amount,row.capacity]),clocks:this.initializeClocks(profile,creationTick,currentTick),countCache:profile.periodic.map(()=>nativeInitialUnitRuleCountCache()),runtime:{format:1,reference:{...reference},creationTick,phase:'creating',propertySelector}});this.records.set(reference.slot,record);return record;
 }
 initializeBootstrap(){
  if(this.records.size||this.pool.snapshot().stamps574.length||!word(this.site.nextUid)||!slot(this.site.maxSlots)||this.site.sourceUnitCount!==this.site.maxSlots||!Array.isArray(this.site.sourceUnits)||this.site.sourceUnits.length!==this.site.maxSlots)throw Error('Explicit fresh source-backed bootstrap Unit table required');
  const nextPool=new NativeUnitPool(this.site.unitPool),savedPool=nextPool.snapshot();
  if(savedPool.stamps574.length!==this.site.maxSlots||savedPool.stamps584.length!==this.site.maxSlots||savedPool.stamps574.some(Boolean)||savedPool.stamps584.some(Boolean)||savedPool.free.length||this.site.sourceUnits.some((row,i)=>row.slot!==i||!word(row.uid)||!/^[0-9a-f]{8}$/.test(row.unit)))throw Error('Original dense bootstrap Unit identities differ');
  const pending=new Map();
  for(const marker of this.site.markers){
   const source=this.site.sourceUnits[marker.slot],{value:profile,resources}=this.profile(marker.definition),bins=initializeResourceBins(resources).bins;
   if(!source||source.unit!==marker.unit||source.uid!==marker.uid||pending.has(marker.slot)||!Array.isArray(marker.links)||marker.links.length||!word(marker.creationTick)||!Array.isArray(marker.flagsWords)||marker.flagsWords.length!==2||!marker.flagsWords.every(word))throw Error('Original supported bootstrap marker record required');
   for(const row of marker.bins){const bin=bins.get(row[0]);if(!Array.isArray(row)||row.length!==2||!bin||!Number.isInteger(row[1]))throw Error('Unknown original saved marker resource');bins.set(row[0],row[1],bin.capacity);}
   const clocks=this.initializeClocks(profile,marker.creationTick,this.site.ticks);
   const record=this.makeRecord({definition:marker.definition,uid:marker.uid,zoneIndex:marker.zoneIndex,boundTransaction:-1,graphicsGroup:marker.graphicsGroup,normalizedPosition:marker.normalizedPosition,transform:marker.runtimeTransform,bytes:profile.initialBytes,flags:flags(BigInt(marker.flagsWords[0])|(BigInt(marker.flagsWords[1])<<32n)),bins:[...bins.bins].map(([id,row])=>[id,row.amount,row.capacity]),clocks,countCache:profile.periodic.map(()=>nativeInitialUnitRuleCountCache()),runtime:{format:1,reference:{slot:marker.slot,stamp:0},creationTick:marker.creationTick,phase:'restored',propertySelector:marker.propertySelector}},nextPool);pending.set(marker.slot,record);
  }
  this.pool.stamps574=nextPool.stamps574;this.pool.stamps584=nextPool.stamps584;this.pool.free=nextPool.free;this.records=pending;return this;
 }
 get(reference){return this.pool.resolve(reference)>=0&&this.records.get(reference.slot)?.root.runtime.reference.stamp===reference.stamp?this.records.get(reference.slot):null;}
 countCacheWord(reference,instance){const record=this.get(reference);if(!record||!Number.isInteger(instance)||instance<0||!Array.isArray(record.countCache)||!record.countCache[instance])throw Error('Current hidden Unit periodic count-cache coverage required');return record.countCache[instance][0];}
 //0061E490 appends a resolved rule registration and a three-word cache.
 //It does NOT append a periodic clock; those remain the definition's prefix.
 appendRuleInstance(reference,rule){const record=this.get(reference);if(!record||!Array.isArray(record.ruleInstances)||!Array.isArray(record.countCache)||!this.definitions.rules[rule]||record.ruleInstances.length>=65536)throw Error('Current hidden Unit rule registration/cache ownership required');const index=record.ruleInstances.length;record.ruleInstances.push(rule);record.countCache.push(nativeInitialUnitRuleCountCache());return index;}
 snapshot(){
  if(!word(this.nextUid))throw Error('Original hidden Unit UID counter required');
  const records=[...this.records.values()].map(record=>{
   const data={definition:record.definition,uid:record.uid,zoneIndex:record.zoneIndex,boundTransaction:record.boundTransaction,graphicsGroup:record.graphicsGroup,normalizedPosition:record.normalizedPosition,transform:record.transform,bytes:record.bytes,clocks:record.clocks,...(record.countCache===undefined?{}:{countCache:record.countCache}),...(record.ruleInstances===undefined?{}:{ruleInstances:record.ruleInstances}),runtime:record.root.runtime,flags:flags(record.root.localFlags),bins:[...record.root.local.bins].map(([id,row])=>[id,row.amount,row.capacity])};this.makeRecord(data);return structuredClone(data);
  });
  return{format:1,origin:{site:this.site.key,sha256:this.site.source.decompressedSha256},nextUid:this.nextUid,records};
 }
 restore(snapshot){
  if(snapshot?.format!==1||snapshot.origin?.site!==this.site.key||snapshot.origin?.sha256!==this.site.source.decompressedSha256||!word(snapshot.nextUid)||!Array.isArray(snapshot.records)||snapshot.records.length>100000)throw Error('Original hidden Unit snapshot origin/coverage required');
  const pending=new Map();for(const data of snapshot.records){const record=this.makeRecord(data),slot=record.root.runtime.reference.slot;if(pending.has(slot))throw Error('Duplicate hidden Unit snapshot slot');pending.set(slot,record);}
  this.records=pending;this.nextUid=snapshot.nextUid;return this;
 }
}
