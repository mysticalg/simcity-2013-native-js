//Exact748e90 span748f21..748f3e: walker initialization resolves418a18b1
//through its owning road-definition registry and stores handler+1c8. This
//does not stand in for that function's unrelated allocation/scheduler setup.
export function nativeSetPedestrianDefaultConnection(state,connectionTypeForKey){
 if(!state||typeof state!=='object'||typeof connectionTypeForKey!=='function')throw Error('Original walker handler/road registry required');
 const kind=connectionTypeForKey(0x418a18b1);if(!Number.isInteger(kind)||kind< -0x80000000||kind>0x7fffffff)throw Error('Original walker default path identity resolution required');state.defaultConnectionType=kind;return kind;
}
