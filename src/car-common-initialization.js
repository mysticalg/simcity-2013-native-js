import {nativeInitializeDestinationSelection,NATIVE_UNLIMITED_TRANSPORT_LIFETIME} from './destination-initialization.js';
const f=Math.fround,index=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));

// 00c276d0's logical fields. Scene fallback vectors are explicit inputs: the
// constructor reads those globals, and a missing capture is not a zero vector.
export function nativeConstructCommonAgent(defaults){
 if(!vector(defaults?.position)||!vector(defaults?.direction))throw Error('Original common constructor fallback vectors required');
 return{lifetime:NATIVE_UNLIMITED_TRANSPORT_LIFETIME,start:0,end:0,candidates:[],sinkIndex:-1,entryIndex:-1,queueIdentity:-1,position:defaults.position.map(f),direction:defaults.direction.map(f),maxSpeed:1,elapsed:0};
}

// 0089e7e0: reset the record, then remove only the first initialized-list
// occurrence by replacing it with the last entry (preserving native ordering).
export function nativeResetCommonAgent(state,id,defaults){
 const common=state?.records?.get(id);
 if(!common||!(state.records instanceof Map)||!Array.isArray(state.initialized)||!index(id)||id<0)throw Error('Original allocated common record and initialized list required');
 const fresh=nativeConstructCommonAgent(defaults);
 Object.assign(common,fresh);
 const at=state.initialized.indexOf(id);
 if(at>=0){state.initialized[at]=state.initialized.at(-1);state.initialized.pop();}
 return common;
}

// 00c27580 followed by 0089ec70's base-speed addition and nonnegative clamp.
// The hash uses the transaction SLOT/GENERATION pair, not its transport type.
export function nativeReferenceCarSpeed(base,variance,reference){
 if(![base,variance].every(n=>Number.isFinite(n)&&Number.isFinite(f(n)))||!reference||!index(reference.slot)||reference.slot<0||!uint(reference.stamp))throw Error('Original scaled speed definition and transaction reference required');
 const first=Math.imul((reference.slot^0x811c9dc5)>>>0,0x1000193);
 const hash=Math.imul((first^reference.stamp)>>>0,0x1000193)|0;
 const speed=f(Math.max(0,f(base)+f(variance)*hash/2**31));
 if(!Number.isFinite(speed))throw Error('Original car speed exceeds verified finite range');
 return speed;
}

// 0089ec70 for Vehicle's actual false +1c age predicate (00b58a20).
// Existing common storage/constructor state is explicit; this neither guesses
// opaque scene defaults nor creates a route or destination building.
export function nativeInitializeCarCommonAgent(state,id,transaction,{rule,definitionForEntry,sinkIndex,transactionReference,resolveTransactionReference,randomState}={}){
 const common=state?.records?.get(id);
 if(!(state?.records instanceof Map)||!Array.isArray(state.initialized)||state.initialized.length>=100000||!index(id)||id<0||!transaction||transaction.id!==id||!index(transaction.entryIndex)||!common||!index(common.sinkIndex)||!index(common.entryIndex)||!Array.isArray(common.candidates)||![definitionForEntry,sinkIndex,transactionReference,resolveTransactionReference].every(fn=>typeof fn==='function'))throw Error('Original allocated car common state and initialization providers required');
 state.initialized.push(id);
 if(common.sinkIndex<0){
  const selection=nativeInitializeDestinationSelection(rule,{sinkIndex,randomState});
  Object.assign(common,selection);
  if(!selection.candidates.length)return common;
  common.sinkIndex=selection.candidates[0];
 }
 if(transaction.entryIndex>=0){
  common.entryIndex=transaction.entryIndex;common.elapsed=0;
  const definition=definitionForEntry(transaction.entryIndex);
  if(!definition||![definition.maxSpeed,definition.speedVariance].every(n=>Number.isFinite(n)&&Number.isFinite(f(n)))||!vector(transaction.position))throw Error('Original scaled transport speed and transaction source position required');
  const reference=transactionReference(id),resolved=resolveTransactionReference(reference);
  if(!index(resolved))throw Error('Missing original transaction-reference resolution');
  common.maxSpeed=resolved===id?nativeReferenceCarSpeed(definition.maxSpeed,definition.speedVariance,reference):Math.max(0,f(definition.maxSpeed));
  common.position=transaction.position.map(f);
 }
 return common;
}
