// Complete 0083ffd0. The common initializer and derived preparation perform
// their real work through the corresponding supplied implementations. A failed
// destination/type initializes no active actor and requests native removal.
export function nativeStartTransportHandler(state,id,transaction,{initializeCommon,resetCommon,requestRemoval,prepare}={}){
 if(!(state?.records instanceof Map)||!Array.isArray(state.active)||state.active.length>=100000||!Number.isInteger(id)||id<0||id>0x7fffffff||transaction?.id!==id||![initializeCommon,resetCommon,requestRemoval,prepare].every(fn=>typeof fn==='function'))throw Error('Original handler common/active state and startup providers required');
 initializeCommon(id,transaction);
 const common=state.records.get(id);
 if(!common||![common.sinkIndex,common.entryIndex].every(n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff))throw Error('Original initialized common destination and entry required');
 if(common.sinkIndex<0||common.entryIndex<0){
  resetCommon(id);requestRemoval(id);return{started:false};
 }
 prepare(id);
 state.active.push(id);
 return{started:true};
}
