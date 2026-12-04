// Verified admission subset. This does not choose a destination or deliver an agent.
export function sinkAdmission(sink, unit, handler) {
  if (
    sink.unsupportedProperties.length ||
    sink.modifierAmount ||
    (sink.modifierResource && sink.modifierResource[0])
  )
    throw Error("Unsupported original sink modifier or property");
  if (typeof unit.simulating !== "boolean")
    throw Error("Missing native unit simulation state");
  if (!unit.simulating) return { capacity: 0, reason: "not-simulating" };
  if (!sink.handlers.length) throw Error("Undecoded sink handler admission");
  if (!sink.handlers.includes(handler))
    return { capacity: 0, reason: "handler" };
  if (typeof unit.localFlags !== "bigint")
    throw Error("Missing native unit flag state");
  for (const test of sink.flagTests)
    if (Boolean(unit.localFlags & (1n << BigInt(test.bit))) !== test.value)
      return { capacity: 0, reason: "flags", bit: test.bit };
  for (const test of sink.binTests) {
    const bin = unit.local?.get(test.resource);
    if (!bin) throw Error("Missing native sink test bin");
    if (bin.amount === (test.invert ? bin.capacity : 0))
      return { capacity: 0, reason: "bin-test", resource: test.resource };
  }
  if (!unit.local || typeof unit.local.get !== "function")
    throw Error("Missing native sink bin state");
  if (sink.resource === null && !sink.connected)
    return { capacity: 10, reason: "no-key-resource" };
  if (sink.connected && !Array.isArray(unit.connected))
    throw Error("Missing explicit native connected-unit state");
  const providers = sink.connected
    ? [...new Set([unit, ...unit.connected])]
    : [unit];
  let capacity = 0,
    amount = 0,
    found = false;
  for (const provider of providers) {
    if (!provider?.local || typeof provider.local.get !== "function")
      throw Error("Missing native connected provider bin state");
    const bin = provider.local.get(sink.resource);
    if (!bin) continue;
    found = true;
    capacity += bin.capacity;
    amount += bin.amount;
  }
  if (!found)
    return sink.connected
      ? { capacity: 0, reason: "no-connected-key-bin" }
      : { capacity: 10, reason: "no-key-bin" };
  if (capacity > 0x7fffffff || amount > 0x7fffffff)
    throw Error("Unsupported connected sink integer overflow");
  const available = sink.invert ? amount : capacity - amount;
  return { capacity: available, reason: available ? "available" : "full" };
}

// Preserve each registration's delivery rule/key. Equal sink IDs can be distinct slots.
export function admittedSinkBindings(data, asset, unit, handler) {
  const bindings = data.bindings[asset];
  if (!bindings) throw Error("Missing original unit sink bindings");
  const result = [];
  for (const binding of bindings) {
    const sink = data.sinks[binding.sink];
    if (!sink) throw Error("Unresolved original sink entry");
    const admission = sinkAdmission(
      binding.keyResource ? { ...sink, resource: binding.keyResource } : sink,
      unit,
      handler,
    );
    if (admission.capacity)
      result.push({ ...binding, capacity: admission.capacity });
  }
  return result;
}

// Partial flag knowledge can prove rejection, never full sink admission.
export function knownSinkFlags(tests,{knownMask,flags}){
 const max=(1n<<64n)-1n;
 if(!Array.isArray(tests)||tests.length>64||typeof knownMask!=='bigint'||typeof flags!=='bigint'||knownMask<0n||knownMask>max||flags<0n||flags>max||(flags&~knownMask)!==0n)throw Error('Invalid partial native flag state');
 const seen=new Set();
 for(const test of tests){if(!Number.isInteger(test.bit)||test.bit<0||test.bit>63||typeof test.value!=='boolean'||seen.has(test.bit))throw Error('Invalid native flag requirement');seen.add(test.bit);}
 const missing=[];
 for(const test of tests){const bit=1n<<BigInt(test.bit);if(!(knownMask&bit)){missing.push(test.bit);continue;}if(Boolean(flags&bit)!==test.value)return {status:'blocked',bit:test.bit};}
 return missing.length?{status:'unknown',missing}:{status:'matched'};
}
