const uint = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

// Proven plain events only: alert -clear, and parameterless uiEvent.
// Other types, flags and parameter references require native consumers.
export function validateUnitEvents(rule) {
  for (const [field, index] of [["successEvents", 20], ["failureEvents", 24]]) {
    const count = rule.raw[index + 1], events = rule[field] ?? [];
    if (!Array.isArray(events) || events.length !== count)
      throw Error("Missing decoded native unit events");
    for (const event of events) {
      if (![event.type, event.flags, event.value, event.parameter].every(uint) ||
          event.parameter !== 0xffffffff ||
          !((event.type === 2 && event.flags === 4) ||
            (event.type === 0x84 && event.flags === 0)))
        throw Error("Unsupported native unit event");
    }
  }
}

export function prepareUnitEvents(rule, success, applied, context) {
  const events = rule[success ? "successEvents" : "failureEvents"] ?? [];
  if (events.length && typeof context.emitEvent !== "function")
    throw Error("Missing native unit event receiver");
  // Repeated-application event semantics are not yet established.
  if (events.length && applied > 1)
    throw Error("Unsupported repeated native unit event application");
  return events.map(event => Object.freeze({ ...event }));
}

export function emitUnitEvents(events, rule, success, applied, context) {
  for (const event of events)
    context.emitEvent(event, { rule: rule.id, success, applied });
}
