import {nativeResetCommonAgent} from './car-common-initialization.js';
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const call=(p,key,...args)=>{if(typeof p?.[key]!=='function')throw Error('Original transport completion owner required: '+key);return p[key](...args);};

// Complete 0083b8b0 mutation. Native only marks the first entry-list match,
// including its all-entry fallback when the common entry index is -1.
export function nativeRemoveTransportEntryWaiter(state,common,id){
 if(!signed(id)||id<0||!signed(common?.entryIndex)||common.entryIndex< -1||!Array.isArray(state?.entries)||state.entries.length>100000)throw Error('Original transport entry waiting lists required');
 const rows=common.entryIndex===-1?state.entries:[state.entries[common.entryIndex]];
 for(const row of rows){if(!Array.isArray(row?.ids)||row.ids.length>100000||!row.ids.every(signed))throw Error('Original entry waiting-list storage required');const at=row.ids.indexOf(id);if(at>=0){row.ids[at]=-1;return;}}
}

// Complete 0083be10 orchestration. Queue removal and car/scene destruction
// remain real registered owners. Active entries are marked, not compacted;
// initialized-list removal follows the original swap-with-last operation.
export function nativeRemoveTransportHandler(state,id,providers){
 const common=state?.records?.get(id);
 if(!signed(id)||id<0||!(state?.records instanceof Map)||!Array.isArray(state.active)||state.active.length>100000||!state.active.every(signed)||!common||!signed(common.queueIdentity))throw Error('Original live transport handler required');
 const count=state.active.length;for(let i=0;i<count;i++)if(state.active[i]===id)state.active[i]=-1;
 const privateRemoved=call(providers,'removePrivateQueue',id,common.queueIdentity);if(typeof privateRemoved!=='boolean')throw Error('Original private-queue removal result required');
 if(!privateRemoved)call(providers,'removePublicQueue',id,common.queueIdentity);
 nativeRemoveTransportEntryWaiter(state,common,id);
 call(providers,'removeActor',id);
 return nativeResetCommonAgent(state,id,providers.commonDefaults);
}

// Complete 0071da50 call order (Vehicle handler virtual +2c). The global
// route manager is a separate owner; it must run before handler destruction.
export function nativeCompleteCarHandler(state,id,providers){
 if(!signed(state?.identity30)||!signed(id)||id<0)throw Error('Original Vehicle handler identity required');
 call(providers,'releaseExternalRoute',state.identity30,id);
 return nativeRemoveTransportHandler(state,id,providers);
}
