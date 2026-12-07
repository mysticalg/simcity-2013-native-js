const uint = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

// Original 0076c310 ordinary parameterless UI-event filters. Slot and stamp
// must both match for flag 1; flag 2 bypasses the UI suppression predicate.
// Special native events below have additional object actions, outside this path.
const specialUI=new Set([0xff3a51ed,0x8fb05786]);
const refValid=ref=>ref===null||ref&&Number.isInteger(ref.slot)&&ref.slot>=-1&&ref.slot<=0x7fffffff&&uint(ref.stamp);
export function unitUIEventVisible(event,state){
  if(event?.type!==0x84||!uint(event.flags)||event.flags>3||event.parameter!==0xffffffff||specialUI.has(event.value))throw Error('Unsupported native unit UI event');
  if(!state||typeof state.suppressed!=='boolean'||!refValid(state.unitRef)||!refValid(state.selectedUnitRef))throw Error('Missing native UI-event suppression or unit-reference state');
  if(!(event.flags&2)&&state.suppressed)return false;
  if(state.unitRef&&(event.flags&1))return !!state.selectedUnitRef&&state.unitRef.slot===state.selectedUnitRef.slot&&state.unitRef.stamp===state.selectedUnitRef.stamp;
  return true;
}

// Alert -clear and ordinary parameterless uiEvent. Other actions and parameter
// payloads still require their corresponding native consumers.
export function validateUnitEvents(rule) {
  for (const [field, index] of [["successEvents", 20], ["failureEvents", 24]]) {
    const count = rule.raw[index + 1], events = rule[field] ?? [];
    if (!Array.isArray(events) || events.length !== count)
      throw Error("Missing decoded native unit events");
    for (const event of events) {
      if (![event.type, event.flags, event.value, event.parameter].every(uint) ||
          event.parameter !== 0xffffffff ||
          !((event.type === 2 && event.flags === 4) ||
            (event.type === 0x84 && event.flags <= 3 && !specialUI.has(event.value))))
        throw Error("Unsupported native unit event");
    }
  }
}

export function prepareUnitEvents(rule, success, applied, context) {
  const events = rule[success ? "successEvents" : "failureEvents"] ?? [];
  if (events.length && typeof context.emitEvent !== "function")
    throw Error("Missing native unit event receiver");
  // 0061ef90 invokes the success callback once after the full application
  // batch; 0076fe50 walks each UI-event record once. Other event consumers are
  // not established by that UI dispatch path.
  if (events.some(event=>event.type!==0x84) && applied > 1)
    throw Error("Unsupported repeated native unit event application");
  return events.filter(event=>{
    if(event.type!==0x84)return true;
    // Existing plain-event consumers can still own the flag-0 UI boundary.
    if(event.flags===0&&context.uiEventState===undefined)return true;
    const state=typeof context.uiEventState==='function'?context.uiEventState(event):context.uiEventState;
    return unitUIEventVisible(event,state);
  }).map(event => Object.freeze({ ...event }));
}

export function emitUnitEvents(events, rule, success, applied, context) {
  for (const event of events)
    context.emitEvent(event, { rule: rule.id, success, applied });
}
