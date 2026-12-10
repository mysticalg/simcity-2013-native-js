import {nativeUnitSoundEventIgnored} from './unit-sound-events.js';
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

// Both tables must be structurally decoded before branch-specific dispatch.
export function validateUnitEventTables(rule) {
  for (const [field, index] of [["successEvents", 20], ["failureEvents", 24]]) {
    const count = rule.raw[index + 1], events = rule[field] ?? [];
    if (!Array.isArray(events) || events.length !== count)
      throw Error("Missing decoded native unit events");
    for (const event of events) {
      if (![event.type, event.flags, event.value, event.parameter].every(uint))
        throw Error("Malformed native unit event");
    }
  }
}

// Alert -clear and ordinary parameterless uiEvent. Other selected actions and
// parameter payloads still require their corresponding native consumers.
// Omitting success retains strict validation of BOTH branches for callers
// that need an entirely supported program (including worker creation).
export function validateUnitEvents(rule,success,soundAliases,dispatchSoundEvent,dispatchAlertEvent,dispatchLifecycleEvent) {
  if(success!==undefined&&typeof success!=='boolean')throw Error('Native event branch must be explicit');
  validateUnitEventTables(rule);
  // 006b6440's failure audio callback guards on the FAILURE offset but reads
  // the SUCCESS sound table. Keep both branches guarded when that callback
  // can run. With the native -1 failure offset it returns before that read.
  const fields=success===true?['successEvents']:success===false&&(rule.raw[24]|0)<0?['failureEvents']:['successEvents','failureEvents'];
  for (const field of fields) {
    for (const event of rule[field]??[]) {
      //An explicit alert-output owner can retain original show records.
      //This does not synthesize an alert definition or claim UI playback.
      if(event.type===2&&event.flags===2&&event.parameter===0xffffffff&&typeof dispatchAlertEvent==='function')continue;
      //These original removal records belong to separate registered
      //presentation observers. An explicit output owner may retain them;
      //this does not synthesize their game/UI effects or interpret their IDs.
      if((event.type===0x85&&event.flags===0||event.type===0x86&&event.flags===2)&&event.parameter===0xffffffff&&typeof dispatchLifecycleEvent==='function')continue;
      if(event.type===3&&event.flags===0&&event.parameter===0xffffffff&&soundAliases!==undefined){if(nativeUnitSoundEventIgnored(event,soundAliases)||typeof dispatchSoundEvent==='function')continue;}
      if (event.parameter !== 0xffffffff ||
          !((event.type === 2 && event.flags === 4) ||
            (event.type === 0x84 && event.flags <= 3 && !specialUI.has(event.value))))
        throw Error("Unsupported native unit event");
    }
  }
}

export function prepareUnitEvents(rule, success, applied, context) {
  validateUnitEvents(rule,success,context.unitSoundAliases,context.dispatchSoundEvent,context.dispatchAlertEvent,context.dispatchLifecycleEvent);
  // Sound events have their own native observer. Only source-proven ignored
  // aliases pass validation here, so they do not reach the alert/UI receiver.
  const events = (rule[success ? "successEvents" : "failureEvents"] ?? []).filter(event=>event.type!==3);
  //006b6400/006b6440 are separate registered sound observers. The failure
  // observer gates on the failure offset but reads the SUCCESS sound table.
  // Retain actual nonignored records for an explicit sound-object consumer.
  const soundEvents=success||(rule.raw[24]|0)>=0?(rule.successEvents??[]).filter(event=>event.type===3&&!nativeUnitSoundEventIgnored(event,context.unitSoundAliases)):[];
  if (events.some(event=>!(event.type===2&&event.flags===2)&&event.type!==0x85&&event.type!==0x86) && typeof context.emitEvent !== "function")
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
  }).concat(soundEvents).map(event => Object.freeze({ ...event }));
}

export function emitUnitEvents(events, rule, success, applied, context) {
  for (const event of events)
    if(event.type===3)context.dispatchSoundEvent(event,{rule:rule.id,success,applied});
    else if(event.type===2&&event.flags===2)context.dispatchAlertEvent(event,{rule:rule.id,success,applied});
    else if(event.type===0x85||event.type===0x86)context.dispatchLifecycleEvent(event,{rule:rule.id,success,applied});
    else context.emitEvent(event, { rule: rule.id, success, applied });
}
