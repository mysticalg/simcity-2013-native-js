const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,signed=n=>Number.isInteger(n)&&n>=-1&&n<=0x7fffffff;
const pending=state=>{if(!Array.isArray(state?.active)||state.active.length>100000||!state.active.every(signed))throw Error('Original transport pending-start vector required');};
//Complete83e5a0 control. Existing state.active is the native+54..58 PENDING
//vector, not a permanent live-actor list.83ffd0 appends and this frame drains
//it before actual movement. Source reference+10 must already be genuinely
//owned by the core payload; never substitute origin+8 or a nearest building.
export function nativeTransportHandlerFrame(state,delta,providers){
 pending(state);
 if(!Number.isFinite(delta)||!Number.isFinite(Math.fround(delta))||!word(state.registryRevision)||typeof state.maskRefreshPending!=='boolean'||!providers||['privateSourcesDirty','refreshPrivateSources','transactionUnitIndex','admit','routeRegistryRevision','refreshRouteContexts','refreshMasks','processContextChanges','move','afterMove'].some(key=>typeof providers[key]!=='function'))throw Error('Original full transport frame state and registered owners required');
 const dirty=providers.privateSourcesDirty();if(typeof dirty!=='boolean')throw Error('Original private-source refresh predicate required');if(dirty)providers.refreshPrivateSources();
 pending(state);const count=state.active.length;let visited=0;
 for(let index=0;index<count;index++){
  const id=state.active[index];if(!signed(id))throw Error('Original pending transport identity became unavailable');if(id===-1)continue;
  const unit=providers.transactionUnitIndex(id,16);if(!signed(unit))throw Error('Original transaction+10 source-reference resolution required');
  providers.admit(id,unit);visited++;
 }
 //Native clears the complete vector, including any items a callback appends
 //beyond the initial count. It does not retain those as a guessed next frame.
 state.active.length=0;
 const revision=providers.routeRegistryRevision();if(!word(revision))throw Error('Original route registry revision required');
 if(revision!==state.registryRevision)providers.refreshRouteContexts();
 if(state.maskRefreshPending)providers.refreshMasks();
 providers.processContextChanges();providers.move(Math.fround(delta));providers.afterMove();
 return {pendingVisited:visited};
}
