import { countBinRule, runBinRule, INT32_MAX, substituteBinOperand } from "./bin-rules.js";
import { validateUnitEvents, prepareUnitEvents, emitUnitEvents } from "./unit-events.js";
import { specializeResourceProperties } from "./resource-properties.js";
const scopes = ["local", "nearby", "map", "global"];
export const AGENT_RESOURCE_FLAG = 0x02000000;
export const CONNECTED_RESOURCE_FLAG = 0x80000000;
const agentScope = rule => rule.raw?.[1] === AGENT_RESOURCE_FLAG;
const connectedScope = rule => rule.raw?.[1] === CONNECTED_RESOURCE_FLAG;
const scopeName = (rule, scope) => scope !== 'nearby' ? scope : agentScope(rule) ? 'agent' : connectedScope(rule) ? 'connected' : scope;
const scopeBins = (rule, context, scope) => context[scopeName(rule,scope)];
function connectedTarget(unit) {
  const valid = value => value && Number.isInteger(value.id) && value.id >= 0 &&
    typeof value.local?.get === 'function' && Array.isArray(value.connected);
  const target = unit?.connected?.[0];
  if (!valid(unit) || unit.connected.length !== 1 || !valid(target) || target === unit ||
      target.id === unit.id || target.local === unit.local || target.connected.filter(node=>node===unit).length !== 1)
    throw Error('Unsupported or missing single connected-unit topology');
  return target;
}
export function singleConnectedUnitContext(unit, extra = {}) {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra))
    throw Error('Invalid native connected-unit context options');
  if (['local','connected','unit'].some(key=>Object.hasOwn(extra,key)))
    throw Error('Cannot replace native connected-unit context inventories');
  const target = connectedTarget(unit);
  return {...extra,unit,local:unit.local,connected:target.local};
}
function validateConnectedScope(rule,context) {
  if (!connectedScope(rule)) return;
  const target = connectedTarget(context.unit);
  if (context.local !== context.unit.local || context.connected !== target.local ||
      ['agent','nearby','map','global'].some(scope=>context[scope] === context.connected))
    throw Error('Unsupported or aliased native connected-unit inventory');
}
function validateAgentScope(rule,context) {
  if (agentScope(rule) && (typeof context.agent?.get !== 'function' ||
      ['local','nearby','map','global'].some(scope => context[scope] === context.agent)))
    throw Error('Missing or aliased native transaction inventory');
}
const word = (words) =>
  BigInt(words?.[0] >>> 0) | (BigInt(words?.[1] >>> 0) << 32n);

// Resolve verified property operands, then runtime from-bin substitutions.
// This does not initialize bins or schedule a rule.
export function specializeUnitRule(rule, context) {
  validateAgentScope(rule,context);
  if (context.floatProperties !== undefined)
    rule = specializeResourceProperties(rule, context.floatProperties, {complete:context.completeFloatProperties === true});
  if (!rule.fromBinCount) return rule;
  const rows = rule.fromBinOperations;
  if (!Array.isArray(rows) || rows.length !== rule.fromBinCount)
    throw Error("Missing decoded dynamic bin operations");
  const copy = structuredClone(rule);
  for (const row of rows) {
    if (row.rawSourceFlags !== (row.sourceScopeIndex | (row.readRemainingCapacity ? 16 : 0)) ||
        row.rawTargetFlags !== (row.targetScopeIndex | (row.writeMode << 4)) ||
        !scopes[row.sourceScopeIndex] || !scopes[row.targetScopeIndex] ||
        ![0, 2, 3, 4].includes(row.writeMode))
      throw Error("Unsupported dynamic bin substitution");
    const bin = scopeBins(rule,context,scopes[row.sourceScopeIndex])?.get(row.sourceResource);
    const operation = copy.scopes[scopes[row.targetScopeIndex]]?.[row.targetOperationIndex];
    if (!bin || !operation) throw Error("Missing dynamic source bin or target operation");
    const value = row.readRemainingCapacity ? bin.capacity - bin.amount : bin.amount;
    if (!Number.isInteger(value) || value < 0 || value > INT32_MAX)
      throw Error("Invalid dynamic bin amount");
    substituteBinOperand(operation,row.writeMode,value);
  }
  copy.fromBinCount = 0;
  copy.raw[12] = 0;
  return copy;
}

// Bounded original UnitRule resource/control executor. Dispatch is external:
// success/failure chain IDs are returned, never guessed or automatically scheduled.
function supported(rule) {
  const r = rule.raw;
  if (
    !Array.isArray(r) ||
    r.length !== 36 ||
    !r.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff)
  )
    throw Error("Missing native UnitRule header");
  if (
    (r[1] !== 0 && r[1] !== AGENT_RESOURCE_FLAG && r[1] !== CONNECTED_RESOURCE_FLAG) ||
    r[12] ||
    r[14] ||
    r[17] ||
    rule.fromBinCount ||
    r.slice(26, 31).some(Boolean) ||
    r[32] ||
    r[33] ||
    r[34] ||
    r[35] ||
    rule.transportId ||
    rule.handlerId ||
    rule.transports.length
  )
    throw Error(
      "Unsupported native unit action, dynamic quantity, property limit, event or agent test",
    );
  validateUnitEvents(rule);
  if (rule.propertyOperations?.some(op => op.opId !== 0 || op.data32 || op.data16 || op.data8))
    throw Error("Unsupported native property specialization");
  if (
    r[13] !== 0xffffffff &&
    (!rule.localControl ||
      !Array.isArray(rule.controlTailWords) ||
      rule.controlTailWords.length !== 8 ||
      ["testMask", "testValue", "setMask", "setValue"].some(
        (k) =>
          !Array.isArray(rule.localControl[k]) ||
          rule.localControl[k].length !== 2 ||
          !rule.localControl[k].every(
            (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff,
          ),
      ))
  )
    throw Error("Missing decoded native controls");
  if (rule.controlTailWords?.some(Boolean))
    throw Error("Unsupported native control remainder");
}
function binRule(rule, operations, minApply = 0, maxApply = 0) {
  return { id: rule.id, operations, minApply, maxApply, fromBinCount: 0 };
}
export function countUnitRule(rule, context) {
  rule = specializeUnitRule(rule, context);
  supported(rule);
  validateConnectedScope(rule,context);
  const control = rule.localControl;
  if (
    control &&
    (word(control.testMask) || word(control.setMask)) &&
    typeof context.localFlags !== "bigint"
  )
    throw Error("Missing native local flag state");
  if (
    control &&
    ((context.localFlags ?? 0n) & word(control.testMask)) !==
      word(control.testValue)
  )
    return { count: 0, reason: "local-flags" };
  let count = INT32_MAX;
  for (const scope of scopes) {
    const operations = rule.scopes[scope];
    if (!operations.length) continue;
    const bins = scopeBins(rule,context,scope), name = scopeName(rule,scope);
    if (!bins) return { count: 0, reason: "missing-scope", scope:name };
    const result = countBinRule(binRule(rule, operations), bins);
    if (!result.count) return { ...result, scope:name };
    count = Math.min(count, result.count);
  }
  if (count > 0 && count < rule.minApply)
    return { count: 0, reason: "minimum" };
  if (rule.maxApply > 0 && rule.maxApply <= INT32_MAX)
    count = Math.min(count, rule.maxApply);
  return { count, reason: count ? "ready" : "resources" };
}
export function runUnitRule(rule, context) {
  rule = specializeUnitRule(rule, context);
  const result = countUnitRule(rule, context);
  const events = prepareUnitEvents(rule, !!result.count, result.count, context);
  if (!result.count) {
    emitUnitEvents(events, rule, false, 0, context);
    return {
      ...result,
      ok: false,
      applied: 0,
      nextRule: rule.onFailRule,
      nextCount: rule.raw[22],
      events,
    };
  }
  const changes = [];
  for (const scope of scopes) {
    const operations = rule.scopes[scope];
    if (!operations.length) continue;
    const write = runBinRule(
      binRule(rule, operations, result.count, result.count),
      scopeBins(rule,context,scope),
    );
    changes.push(
      ...(write.changes || []).map((change) => ({ ...change, scope:scopeName(rule,scope) })),
    );
    if (!write.ok) return { ...write, changes, scope:scopeName(rule,scope), nextRule: null };
  }
  const control = rule.localControl;
  if (control) {
    const mask = word(control.setMask);
    context.localFlags = BigInt.asUintN(
      64,
      ((context.localFlags ?? 0n) & ~mask) | (word(control.setValue) & mask),
    );
  }
  emitUnitEvents(events, rule, true, result.count, context);
  return {
    ok: true,
    events,
    applied: result.count,
    changes,
    nextRule: rule.onSuccessRule,
    nextCount: rule.raw[18],
  };
}
