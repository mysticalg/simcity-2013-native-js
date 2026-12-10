//Complete83b630. Two actually updated contexts is the native per-call
//budget; a context marked+88 only clears that byte and consumes no budget.
//The real+b8 iterator owns/advances contextCursor and signals a full wrap.
export function nativeProcessTransportRouteContexts(state,providers){
 if(!Number.isInteger(state?.contextCursor)||state.contextCursor< -0x80000000||state.contextCursor>0xffffffff||!providers||['nextContext','refreshContext','processContext'].some(key=>typeof providers[key]!=='function'))throw Error('Original transport route-context cursor and owners required');
 const first=state.contextCursor;let budget=2,visited=0,processed=0;
 while(true){
  if(++visited>100000)throw Error('Original route-context iteration exceeds browser guard');
  const context=providers.nextContext(state);if(context===null)return {processed,visited:visited-1};
  if(!Number.isInteger(context?.updated88)||context.updated88<0||context.updated88>255)throw Error('Original route-context updated byte required');
  if(context.updated88!==0)context.updated88=0;
  else{providers.refreshContext(context);providers.processContext(context,1000);budget--;processed++;}
  if(budget<1||state.contextCursor===first)return {processed,visited};
 }
}
