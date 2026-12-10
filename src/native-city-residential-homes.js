import {nativeUnitRuleClockStorage,nativeInitializeUnitRuleClock} from './unit-rule-clock.js';
import {nativeInitialUnitRuleCountCache} from './unit-rule-count-cache.js';
import {specializeRuleSchedule} from './rule-schedule.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff,int=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const same=(a,b)=>a?.slot===b?.slot&&a?.stamp===b?.stamp;

// Lifetime/migration owner for the selected genuine residential construction
// programs. A legacy browser declaration may enter original OnCreate once;
// its existing owned bins are never reset or filled from declarations here.
// Selected clocks retain original source instance IDs in the common queue.
export class NativeCityResidentialHomes{
 constructor({city,creation,construction,workerPrograms=null,core,world,sinks,snapshot=null}){
  if(!city?.nativeUnits?.pool||!Array.isArray(city.lots)||creation?.format!==1||construction?.format!==1||!word(core?.word17a0)||!Array.isArray(core.periods?.keys)||typeof world?.place!=='function'||typeof world.runPeriodicRoot!=='function'||typeof sinks?.register!=='function'||typeof sinks.unitForReference!=='function')throw Error('Actual residential City, core, lifecycle and shared sink owners required');
  if(workerPrograms!==null&&(workerPrograms?.format!==1||workerPrograms.role!=='original-residential-worker-programs'))throw Error('Actual optional residential worker programmes required');
  Object.assign(this,{city,creation,construction,workerPrograms,core,world,sinks});this.rules={...construction.rules,...workerPrograms?.rules};this.metadata=new Map();this.attempts=new Map();
  if(snapshot!==null)this.restore(snapshot);
 }
 supported(record){return !!this.creation.assets[record?.asset]&&!!this.construction.assets[record?.asset]&&record.nodes.length===1&&!record.root.children.length&&!record.root.connected.length;}
 bindings(asset){return[...this.construction.assets[asset].periodic,...this.workerPrograms?.assets[asset]?.periodic??[]].sort((a,b)=>a.periodicIndex-b.periodicIndex);}
 schedule(asset,rule){const profile=this.creation.assets[asset],source=this.rules[rule];if(!source)throw Error('Original residential periodic program required');return specializeRuleSchedule({...source,propertyOperations:source.propertyOperations.filter(op=>op.opId===0)},profile.floatProperties).schedule;}
 attach(lotId,saved=null){
  const record=this.city.nativeUnits.lots.get(lotId),root=record?.root,ref=root?.runtime?.reference;
  if(!this.supported(record)||root.runtime?.format!==1||root.runtime.phase!=='created'||!word(root.runtime.creationTick)||typeof root.localFlags!=='bigint'||this.city.nativeUnits.pool.resolve(ref)!==ref.slot)throw Error('Actual complete residential Unit lifetime required');
  if(this.metadata.has(ref.slot))throw Error('Residential lifetime metadata already owned');
  const registrations=this.sinks.periodicInstances(record.asset),clocks=this.bindings(record.asset).map(binding=>{
   if(!index(binding.periodicIndex)||binding.periodicIndex>=registrations.length||this.sinks.registry.ruleIndex(parseInt(binding.rule,16))!==registrations[binding.periodicIndex])throw Error('Original construction periodic source instance differs');
   const clock=nativeUnitRuleClockStorage();nativeInitializeUnitRuleClock(clock,this.schedule(record.asset,binding.rule),{createdTick:root.runtime.creationTick,getTick:()=>this.core.word17a0,resolvePeriod:key=>this.core.periods.keys.indexOf(key)});
   return{rule:binding.rule,sourceInstance:binding.periodicIndex,clock,cache:nativeInitialUnitRuleCountCache()};
  });
  const value={lotId,asset:record.asset,record,reference:{...ref},clocks,resourceSnapshot:0};
  if(saved){
   if(saved.lotId!==lotId||saved.asset!==record.asset||!same(saved.reference,ref)||!word(saved.resourceSnapshot)||!Array.isArray(saved.clocks)||saved.clocks.length>clocks.length)throw Error('Saved residential construction lifetime differs');
   const seen=new Set();for(const source of saved.clocks){const target=clocks.find(row=>row.sourceInstance===source.sourceInstance);if(!target||seen.has(source.sourceInstance)||source.rule!==target.rule||!Array.isArray(source.clock)||source.clock.length!==7||!source.clock.every(int)||!Array.isArray(source.cache)||source.cache.length!==3||!source.cache.every(int))throw Error('Saved original residential clock/cache differs');seen.add(source.sourceInstance);target.clock=[...source.clock];target.cache=[...source.cache];}
   //A newly introduced exact worker registration gets its genuine original
   //clock initializer and saved creation tick. Existing construction/worker
   //clocks and cached counts are retained byte-for-byte, never restarted.
   for(const target of clocks)if(!seen.has(target.sourceInstance)&&!this.workerPrograms?.assets[record.asset]?.periodic.some(row=>row.periodicIndex===target.sourceInstance&&row.rule===target.rule))throw Error('Saved original construction clock is missing');
   value.resourceSnapshot=saved.resourceSnapshot;
  }
  this.metadata.set(ref.slot,value);return value;
 }
 current(slot){const meta=this.metadata.get(slot);if(!meta||this.city.nativeUnits.lots.get(meta.lotId)!==meta.record||!same(meta.record.root.runtime?.reference,meta.reference)||this.city.nativeUnits.pool.resolve(meta.reference)!==slot)throw Error('Current residential construction lifetime required');return meta;}
 reconcile(){
  const live=new Map(this.city.lots.map(lot=>[lot.id,lot]));
  for(const[lotId,attempt]of this.attempts)if(live.get(lotId)?.asset!==attempt.asset)this.attempts.delete(lotId);
  for(const[slot,meta]of this.metadata)if(this.city.nativeUnits.lots.get(meta.lotId)!==meta.record||!same(meta.record.root.runtime?.reference,meta.reference))throw Error('Residential retirement must cancel original sinks and transactions before reconciliation');
  const results=[];
  for(const lot of [...this.city.lots].sort((a,b)=>a.id-b.id)){
   const record=this.city.nativeUnits.lots.get(lot.id);if(!this.supported(record))continue;const root=record.root,hasRuntime=root.runtime!==undefined,hasFlags=root.localFlags!==undefined;
   if(hasRuntime!==hasFlags)throw Error('Partial residential native lifetime cannot be silently recreated');
   if(hasRuntime){
    if(this.city.nativeUnits.pool.resolve(root.runtime.reference)!==root.runtime.reference.slot)throw Error('Stale residential native lifetime cannot be recreated');
    if(!this.sinks.unitForReference(root.runtime.reference))this.sinks.register(lot.id,root.runtime.reference,this.world);
    if(!this.metadata.has(root.runtime.reference.slot))this.attach(lot.id);
    continue;
   }
   if(this.attempts.has(lot.id))continue;
   const result=this.world.place(lot.id,this.core.word17a0);
   if(typeof result?.ok!=='boolean')throw Error('Original residential placement result required');
   this.attempts.set(lot.id,{lotId:lot.id,asset:record.asset,result:result.ok?0:result.result,rule:result.eligibility?.rule??null});
   if(result.ok)this.attach(lot.id);results.push({lotId:lot.id,...result});
  }
  return results;
 }
 prepareUnits(){this.reconcile();let refreshed=0;for(const[slot]of this.metadata){const meta=this.current(slot),unit=this.sinks.unitForReference(meta.reference);if(!unit)throw Error('Actual residential core view required');if(meta.resourceSnapshot!==unit.binChanges){meta.resourceSnapshot=unit.binChanges;this.sinks.refresh(meta.lotId,false);refreshed++;}}return refreshed;}
 periodicUnits(){return [...this.metadata].sort(([a],[b])=>a-b).map(([unitIndex])=>{const meta=this.current(unitIndex),profile=this.construction.assets[meta.asset];return{unitIndex,record:{root:meta.record.root,clocks:meta.clocks,bytes:{'64':profile.initialActiveByte,'65':profile.initialInactiveByte,'67':1}},profile:{periodic:meta.clocks.map(row=>({rule:row.rule,sourceInstance:row.sourceInstance}))},rules:this.rules,scheduleFor:i=>this.schedule(meta.asset,meta.clocks[i].rule)};});}
 cacheWord(slot,instance){const row=this.current(slot).clocks.find(row=>row.sourceInstance===instance);if(!row)throw Error('Actual selected residential periodic cache required');return row.cache[0];}
 runRule(slot,instance){const meta=this.current(slot),row=meta.clocks.find(row=>row.sourceInstance===instance);if(!row)throw Error('Actual selected residential periodic instance required');const result=this.world.runPeriodicRoot(meta.lotId,row.rule),first=result.trace?.[0],rule=this.rules[row.rule];
  //0061EF90/0061F3D0 update the source instance's count cache once for
  //the complete application batch, including construction's application0.
  if(first?.id===row.rule){if(first.ok){if(row.cache[0]<0)row.cache[0]=0;row.cache[0]=(row.cache[0]+1)|0;if((rule.raw[18]|0)>0&&row.cache[0]>=(rule.raw[18]|0))row.cache[0]=0;}else{if(row.cache[0]>0)row.cache[0]=0;row.cache[0]=(row.cache[0]-1)|0;if((rule.raw[22]|0)>0&&((-row.cache[0])|0)>=(rule.raw[22]|0))row.cache[0]=0;}}
  return result;
 }
 snapshot(){return{format:1,attempts:[...this.attempts.values()].map(row=>({...row})),metadata:[...this.metadata.values()].map(meta=>({lotId:meta.lotId,asset:meta.asset,reference:{...meta.reference},resourceSnapshot:meta.resourceSnapshot,clocks:meta.clocks.map(row=>({rule:row.rule,sourceInstance:row.sourceInstance,clock:[...row.clock],cache:[...row.cache]}))}))};}
 restore(snapshot){
  if(snapshot?.format!==1||!Array.isArray(snapshot.attempts)||!Array.isArray(snapshot.metadata)||snapshot.attempts.length>5000||snapshot.metadata.length>5000)throw Error('Saved residential migration and construction metadata required');
  for(const row of snapshot.attempts){const record=this.city.nativeUnits.lots.get(row?.lotId);if(!index(row?.lotId)||this.attempts.has(row.lotId)||record?.asset!==row.asset||!int(row.result)||!(row.rule===null||typeof row.rule==='string'&&/^[0-9a-f]{8}$/.test(row.rule)))throw Error('Saved one-time residential migration result differs');this.attempts.set(row.lotId,{...row});}
  for(const row of snapshot.metadata)this.attach(row.lotId,row);
 }
}
