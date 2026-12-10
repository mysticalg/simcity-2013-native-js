import {nativeRoadJournalHeader,nativeRoadJournalWord,nativeRoadJournalArray} from './road-world.js';

const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const f=Math.fround;
const flagString=value=>value.toString(16).padStart(16,'0');
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));

//0061D59A..0061D5EC, executed by00621D50 after declaration initialization.
//These are whole play-area bounds (core+AC), unlike the birth offset's
//first PlayCell (core+B0). Values outside [0,1] remain outside [0,1].
export function nativeUnitNormalizedPosition(position,playArea){
 if(!Array.isArray(position)||position.length!==3||!position.every(finite)||
    !Array.isArray(playArea)||playArea.length!==6||!playArea.every(finite))
  throw Error('Original Unit position and play-area bounds required');
 return [0,1].map(axis=>f(f(f(position[axis])-f(playArea[axis]))/f(f(playArea[axis+3])-f(playArea[axis]))));
}

function command(core,opcode,a,b){
 if(core.word1904<core.word17a0){nativeRoadJournalHeader(core.stream,0,(core.word17a0-core.word1904)>>>0,0);core.word1904=core.word17a0;}
 nativeRoadJournalHeader(core.stream,opcode,a,b);
}
function floatWord(value){const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,value,true);return view.getUint32(0,true);}
function writeTransform(stream,frame){
 //Complete004A75E0 uses8F1790/8F1C30 and51D110/51D150.
 let flags=(frame.flags|8)&0xffff;flags=f(frame.scale)===1?flags&~1:flags|1;
 const header=new Uint8Array(2);new DataView(header.buffer).setUint16(0,flags,false);stream.write(header);
 if(flags&1)nativeRoadJournalWord(stream,floatWord(frame.scale),0);
 if(flags&2)nativeRoadJournalArray(stream,frame.basis.map(floatWord),0);
 if(flags&4)nativeRoadJournalArray(stream,frame.position.map(floatWord),0);
}

//Concrete selected-Unit portion of005DEA60. This owner intentionally has
//the original005E3BE0 null transform controller and empty observer lists;
//none of the unimplemented original application modules are registered.
//The spatial manager is disabled by its original zero constructor state.
//Actual sink registration/refresh stays with the shared target registry.
export class NativeHiddenUnitPhase{
 constructor({hidden,core,registerSinks=null,refreshSinks=null,resetUnit=null,snapshot=null}){
  if(!hidden?.records||!hidden.pool||![core?.word17a0,core?.word1904].every(word)||
     !signed(core.word1908)||typeof core.stream?.write!=='function'||
     !Number.isInteger(core.busy)||core.busy<0||core.busy>255||
     registerSinks!==null&&typeof registerSinks!=='function'||refreshSinks!==null&&typeof refreshSinks!=='function'||resetUnit!==null&&typeof resetUnit!=='function')
   throw Error('Actual selected hidden Unit, core journal and target registry owners required');
  Object.assign(this,{hidden,core,registerSinks,refreshSinks,resetUnit});
  this.metadata=new Map();this.retired=[];
  for(const [slot,record]of hidden.records)this.initializeRecord(record,slot);
  if(snapshot!==null)this.restore(snapshot);
 }

 initializeRecord(record,slot){
  if(this.hidden.get(record?.root?.runtime?.reference)!==record||record.root.runtime.reference.slot!==slot)
   throw Error('Actual current selected Unit required');
  //0061FA20 initializes prior flags+208/+20C, resource revision+35C
  //and its snapshot+360, delayed-change+5C/+60.00621D50 resets both
  //revision words. The saved property selector+364 is a different field.
  this.metadata.set(slot,{stamp:record.root.runtime.reference.stamp,resourceRevision:0,resourceSnapshot:0,flagsSnapshot:'0000000000000000',delayedChange:false,lastChangeTick:0});
 }

 markResourceChanges(record,result){
  const meta=this.metadata.get(record?.root?.runtime?.reference?.slot);
  if(!meta||meta.stamp!==record.root.runtime.reference.stamp)throw Error('Actual selected Unit resource revision owner required');
  //0061EA87 increments once after a successful local operation batch.
  if(result?.changes?.some(row=>row.scope==='local'&&row.before!==row.after))meta.resourceRevision=(meta.resourceRevision+1)>>>0;
 }

 journalCreated(record,slot){
  if(this.hidden.get(record?.root?.runtime?.reference)!==record||slot!==record.root.runtime.reference.slot)
   throw Error('Actual newly created selected Unit required');
  command(this.core,6,slot,0);
  nativeRoadJournalWord(this.core.stream,parseInt(record.root.unitId,16),0);
  writeTransform(this.core.stream,record.transform);
  nativeRoadJournalWord(this.core.stream,record.root.runtime.propertySelector,0);
  nativeRoadJournalWord(this.core.stream,record.graphicsGroup,0);
 }

 journalRuleTrigger(unit,instance,kind){
  if(!Number.isInteger(unit)||unit<0||!signed(instance)||!Number.isInteger(kind)||kind<0||kind>255)
   throw Error('Original attached rule instance and trigger kind required');
  if(unit!==this.core.word1908){this.core.word1908=unit;command(this.core,2,unit,0);}
  command(this.core,3,0,kind);nativeRoadJournalWord(this.core.stream,instance,0);
 }

 beforeSuccessAction(record,rule,count,instanceIndex){
  const ref=record?.root?.runtime?.reference;
  if(this.hidden.get(ref)!==record||!Array.isArray(rule?.raw)||!signed(count)||
     !Array.isArray(record.ruleInstances)||!Array.isArray(record.countCache))
   throw Error('Actual selected rule execution/count-cache owner required');
  const instance=instanceIndex??record.ruleInstances.indexOf(rule.id),cache=record.countCache[instance];
  if(record.ruleInstances[instance]!==rule.id)throw Error('Original attached success rule identity differs');
  if(instance<0||!cache)throw Error('Original attached rule instance required');
  if(cache[0]<0)cache[0]=0;
  cache[0]=(cache[0]+1)|0;
  const threshold=rule.raw[18]|0;
  if(threshold<=0||cache[0]<threshold)return false;
  cache[0]=0;
  const next=rule.raw[19]>>>0;
  if(next!==0){
   let successor=cache[1];
   if(successor<0){
    const key=next.toString(16).padStart(8,'0');
    if(this.hidden.definitions.rules[key]){
     successor=this.hidden.appendRuleInstance(ref,key);
     this.journalRuleTrigger(ref.slot,successor,1);
    }
   }
   if(successor>=0)cache[1]=successor;
  }
  return true;
 }

 //0061F3D0 is distinct from the positive success counter: negate/threshold
 // uses signed32 wrap, including the native INT_MIN edge case.
 beforeFailureAction(record,rule,count,instanceIndex){
  const ref=record?.root?.runtime?.reference;
  if(this.hidden.get(ref)!==record||!Array.isArray(rule?.raw)||!Array.isArray(record.ruleInstances)||!Array.isArray(record.countCache))throw Error('Actual selected rule failure/count-cache owner required');
  const instance=instanceIndex??record.ruleInstances.indexOf(rule.id),cache=record.countCache[instance];
  if(record.ruleInstances[instance]!==rule.id)throw Error('Original attached failure rule identity differs');
  if(instance<0||!cache||!signed(cache[0]))throw Error('Original attached failure rule instance required');
  if(cache[0]>0)cache[0]=0;
  cache[0]=(cache[0]-1)|0;
  const threshold=rule.raw[22]|0;
  if(threshold<1||(-cache[0]|0)<threshold)return false;
  cache[0]=0;
  const next=rule.raw[23]>>>0;
  if(next!==0){
   let successor=cache[2];
   if(successor<0){
    const key=next.toString(16).padStart(8,'0');
    if(this.hidden.definitions.rules[key]){
     successor=this.hidden.appendRuleInstance(ref,key);
     this.journalRuleTrigger(ref.slot,successor,0);
    }
   }
   if(successor>=0)cache[2]=successor;
  }
  return true;
 }

 //005DF400's selected marker case: no slot5 rules, graphics observer,
 //sink bindings or attached Units. Both generation arrays are invalidated
 //before byte65 and the deferred reset/free queue are updated.
 requestDeletion(record,reference){
  const profile=this.hidden.definitions.assets[record?.definition];
  if(this.core.busy)return false;
  if(this.hidden.get(reference)!==record)return false;
  if(record.definition!=='unit-e5b99030'||profile.eventRegistrations['5'].length||
     record.boundTransaction!==-1||record.root.children.length||record.root.connected.length)
   throw Error('Selected original marker deletion coverage exceeded');
  const stamp=this.hidden.pool.invalidate(reference.slot).stamp;
  record.bytes['65']=1;
  this.retired.push({slot:reference.slot,stamp});
  this.hidden.records.delete(reference.slot);this.metadata.delete(reference.slot);
  return true;
 }

 prepareUnits(){
  //005DDCD0 journals the whole queued set before any reset/free operation.
  if(this.retired.length){
   command(this.core,9,this.retired.length,0);
   //005CF370 stores the low16bits of every32-bit slot in network order,
   //continuing through the entire set even when an earlier write failed.
   for(const row of this.retired){const bytes=new Uint8Array(2);new DataView(bytes.buffer).setUint16(0,row.slot&0xffff,false);this.core.stream.write(bytes);}
   for(const row of this.retired){
    if(this.hidden.records.has(row.slot)||this.hidden.pool.stamp574(row.slot)!==row.stamp)
     throw Error('Original deferred Unit reset/free ownership changed');
    this.hidden.pool.release(row.slot,slot=>{this.resetUnit?.(slot);});
   }
   this.retired.length=0;
  }
  //00605D30's disabled spatial branch returns immediately.005FC570
  //initializes only the fallback schedule stack; selected clocks all use
  //their recovered schedule declarations instead of that fallback.
  let refreshed=0;
  for(const [slot,record]of this.hidden.records){
   if(record.bytes['65'])continue;
   const meta=this.metadata.get(slot);
   if(!meta||meta.stamp!==record.root.runtime.reference.stamp)
    throw Error('Original selected Unit prepass snapshot required');
   if(meta.delayedChange||record.bytes['66'])throw Error('Unsupported selected Unit change/custom-rule refresh');
   if(meta.resourceSnapshot!==meta.resourceRevision){
    meta.resourceSnapshot=meta.resourceRevision;
    if(this.refreshSinks===null)throw Error('Actual selected Unit sink refresh registry required');
    this.refreshSinks(record,slot,false);refreshed++;
   }
   //With the source-null controller, position/state67 do not change here.
   //The source-empty flag-observer list still commits the current flags.
   meta.flagsSnapshot=flagString(record.root.localFlags);
  }
  return refreshed;
 }

 creationOwners(){return{
  beforeCreation:[],afterCreation:[],
  journalCreated:(record,slot)=>{this.initializeRecord(record,slot);this.journalCreated(record,slot);},
  registerHandlers:(record,slot)=>{if(!this.registerSinks)throw Error('Actual selected Unit sink registration owner required');this.registerSinks(record,slot);},
  publishSpatial:()=>{}, //Complete006055E0's source-disabled manager branch.
  afterPlacement:(record,slot,result)=>{
   if(this.hidden.definitions.assets[record.definition].secondaryKeys.length)throw Error('Unsupported original regional secondary placement');
   for(const program of result?.programs??[])for(const row of program.trace)this.markResourceChanges(record,row);
  },
 };}

 snapshot(){return{format:1,metadata:[...this.metadata].map(([slot,row])=>({slot,...row})),retired:structuredClone(this.retired)};}
 restore(data){
  if(data?.format!==1||!Array.isArray(data.metadata)||!Array.isArray(data.retired))throw Error('Original selected Unit prepass snapshot required');
  const next=new Map();
  for(const row of data.metadata){
   const record=this.hidden.records.get(row?.slot);
   if(!record||next.has(row.slot)||row.stamp!==record.root.runtime.reference.stamp||!word(row.resourceRevision)||!word(row.resourceSnapshot)||
      !/^[0-9a-f]{16}$/.test(row.flagsSnapshot)||typeof row.delayedChange!=='boolean'||!word(row.lastChangeTick))
    throw Error('Invalid original selected Unit prepass snapshot');
   next.set(row.slot,{stamp:row.stamp,resourceRevision:row.resourceRevision,resourceSnapshot:row.resourceSnapshot,flagsSnapshot:row.flagsSnapshot,delayedChange:row.delayedChange,lastChangeTick:row.lastChangeTick});
  }
  if(next.size!==this.hidden.records.size)throw Error('Selected Unit prepass snapshot coverage differs');
  const seen=new Set();
  for(const row of data.retired){if(!Number.isInteger(row?.slot)||row.slot<0||!word(row.stamp)||seen.has(row.slot)||this.hidden.records.has(row.slot)||!this.hidden.pool.allocated(row.slot)||this.hidden.pool.stamp574(row.slot)!==row.stamp)throw Error('Invalid original deferred Unit reset/free snapshot');seen.add(row.slot);}
  this.metadata=next;this.retired=structuredClone(data.retired);return this;
 }
}
