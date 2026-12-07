const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const ruleId=n=>typeof n==='string'&&/^[0-9a-f]{8}$/.test(n);

// Native 005df240 owns one event's ordered rules; 005df0e0 owns the full
// execution of each rule, including its success/failure continuation stack.
// runRule returns whether that unit reference remained valid, not whether
// the rule's resource predicate succeeded. Unknown actions must throw.
export function dispatchNativeUnitEvent(registrations,context){
 if(!Array.isArray(registrations)||registrations.some(row=>!ruleId(row?.rule))||
    typeof context?.readStamp!=='function'||typeof context?.runRule!=='function')throw Error('Original event registrations and explicit dispatcher interfaces required');
 if(context.boundTransaction!==null)throw Error('Native event transaction cleanup is not bound');
 const stamp=context.readStamp();if(!uint(stamp))throw Error('Original unit reference stamp required');
 const trace=[];
 for(const row of registrations){
  const valid=context.runRule(row.rule);if(typeof valid!=='boolean')throw Error('Native rule dispatcher must return reference validity');
  trace.push(row.rule);
  if(!valid)return {ok:false,trace};
  const current=context.readStamp();if(!uint(current))throw Error('Original unit reference stamp required');
  if(current!==stamp)break;
 }
 return {ok:true,trace};
}

// The already-created native unit reaches 005e6540 after allocation,
// declaration and creation observers. That owner runs slot 0, then slot 1,
// and returns -3 if either dispatcher reports an invalid unit reference.
// This helper does not allocate a unit, run missing observers, reset flags,
// or turn a save restore/grown transition into a fresh creation event.
export function dispatchNativeCreationEvents(profile,context){
 if(!profile||!Array.isArray(profile.canCreateRegistrations)||!Array.isArray(profile.registrations)||
    !Number.isInteger(context?.unitId)||context.unitId<0||context.unitId>0x7fffffff)throw Error('Original fresh-unit creation profile required');
 const slots=[];
 for(const [slot,registrations]of [[0,profile.canCreateRegistrations],[1,profile.registrations]]){
  const result=dispatchNativeUnitEvent(registrations,context);slots.push({slot,...result});
  if(!result.ok)return {ok:false,result:-3,slots};
 }
 return {ok:true,result:context.unitId,slots};
}
