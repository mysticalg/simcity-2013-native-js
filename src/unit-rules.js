import { countBinRule, runBinRule, INT32_MAX, substituteBinOperand } from "./bin-rules.js";
import { validateUnitEventTables, prepareUnitEvents, emitUnitEvents } from "./unit-events.js";
import { specializeResourceProperties } from "./resource-properties.js";
import { specializeRuleApplicationLimits } from "./rule-application-limits.js";
import {prepareUnitPropertyView,applyUnitPropertyView} from './unit-property-views.js';
import {specializeUnitMapRegion} from './unit-map-regions.js';
import {countNativeUnitMapOperations,applyNativeUnitMapOperations} from './unit-map-operations.js';
const scopes = ["local", "nearby", "map", "global"];
export const AGENT_RESOURCE_FLAG = 0x02000000;
export const CONNECTED_RESOURCE_FLAG = 0x80000000;
export const BOUND_TRANSACTION_FLAG = 0x01000000;
export const MAP_REGION_FLAG = 0x18;
const mapRegionScope=rule=>rule.raw?.[1]===MAP_REGION_FLAG;
function mapRegionState(rule,context){
 const owner=context.unitMaps,region=owner?.regions?.[rule.raw[14]];
 if(!owner||typeof owner.fields?.get!=='function'||!Array.isArray(region)||rule.raw[14]<0||rule.raw[14]>3||rule.scopes.nearby.length||rule.scopes.global.length)throw Error('Unsupported native Unit map owner or mixed scope');
 if(rule.scopes.map.some(op=>op.output>=0&&op.output-Math.max(0,op.input)!==0)&&typeof context.onMapChanged!=='function')throw Error('Unsupported native map-change receiver');
 return {fields:owner.fields,region};
}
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
  // 006201e0 -> 0061cf50: without a bound transaction or a declared
  // prototype, any nonzero agent input makes eligibility zero. This is an
  // explicit absent-transaction case, not a fabricated empty inventory.
  if (agentScope(rule) && context.boundTransaction === null &&
      Object.hasOwn(context,'boundTransaction') && !Object.hasOwn(context,'agent') &&
      !rule.transportId && rule.scopes.nearby.some(op=>op.input!==0)) return;
  if (agentScope(rule) && (typeof context.agent?.get !== 'function' ||
      ['local','nearby','map','global'].some(scope => context[scope] === context.agent)))
    throw Error('Missing or aliased native transaction inventory');
}
const word = (words) =>
  BigInt(words?.[0] >>> 0) | (BigInt(words?.[1] >>> 0) << 32n);

// Resolve verified property operands, then runtime from-bin substitutions.
// This does not initialize bins or schedule a rule.
export function specializeUnitRule(rule, context, missingSource) {
  validateAgentScope(rule,context);
  if(context.intProperties!==undefined)rule=specializeUnitMapRegion(rule,context.intProperties,{complete:context.completeIntProperties===true});
  if (context.floatProperties !== undefined)
    rule = specializeRuleApplicationLimits(rule,context.floatProperties,{complete:context.completeFloatProperties===true});
  if (context.floatProperties !== undefined || context.keyProperties !== undefined)
    rule = specializeResourceProperties(rule, context.floatProperties??{}, {complete:context.completeFloatProperties===true,keyProperties:context.keyProperties,completeKeys:context.completeKeyProperties===true});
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
    const inventory = scopeBins(rule,context,scopes[row.sourceScopeIndex]);
    const bin = inventory?.get(row.sourceResource);
    const operation = copy.scopes[scopes[row.targetScopeIndex]]?.[row.targetOperationIndex];
    if (!operation || !inventory || typeof inventory.get !== 'function' || (!bin && !missingSource))
      throw Error("Missing dynamic source bin or target operation");
    // 006070c0 writes zero and returns false for a missing resource in an
    // explicitly supplied inventory. Missing inventory/topology stays unknown.
    if (!bin) missingSource(row);
    const value = !bin ? 0 : row.readRemainingCapacity ? bin.capacity - bin.amount : bin.amount;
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
function supported(rule, unbound = false, propertyView = false) {
  const r = rule.raw;
  if (
    !Array.isArray(r) ||
    r.length !== 36 ||
    !r.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff)
  )
    throw Error("Missing native UnitRule header");
  if (
    (r[1] !== 0 && r[1] !== AGENT_RESOURCE_FLAG && r[1] !== CONNECTED_RESOURCE_FLAG && r[1]!==MAP_REGION_FLAG && !(unbound && r[1] === BOUND_TRANSACTION_FLAG)) ||
    r[12] ||
    (!mapRegionScope(rule)&&r[14]) ||
    r[17] ||
    rule.fromBinCount ||
    r.slice(26, 30).some(Boolean) ||
    (!unbound && r[30] && !propertyView) ||
    r[32] ||
    (!unbound && (r[33] || r[34])) ||
    r[35] ||
    (!unbound && (rule.transportId || rule.handlerId || rule.transports.length))
  )
    throw Error(
      "Unsupported native unit action, dynamic quantity, property limit, event or agent test",
    );
  validateUnitEventTables(rule);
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
function prepareUnitRuleCount(rule, context) {
  let missingDynamicSource = false;
  rule = specializeUnitRule(rule, context, ()=>{missingDynamicSource=true;});
  // 006201e0 tests the bound transaction after local/global controls and the
  // batch limit, before any resource counting or transport lookup. Only the
  // proven unit-batch form is admitted here; unknown binding is not absence.
  const unbound = rule.raw?.[1] === BOUND_TRANSACTION_FLAG &&
    Object.hasOwn(context,'boundTransaction') && context.boundTransaction === null &&
    rule.minApply === 1 && rule.maxApply === 1;
  // An explicitly absent bound transaction fails before action dispatch.
  // Otherwise resolve/validate this action before resource/control writes.
  const propertyView=unbound?null:prepareUnitPropertyView(rule,context);
  supported(rule, unbound,propertyView!==null);
  const mapState=mapRegionScope(rule)?mapRegionState(rule,context):null;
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
    return {rule,result:{ count: 0, reason: "local-flags" }};
  if (unbound) return {rule,result:{ count: 0, reason: 'missing-bound-transaction' }};
  if (missingDynamicSource) return {rule,result:{count:0,reason:'missing-dynamic-bin'}};
  let count = INT32_MAX;
  for (const scope of scopes) {
    const operations = rule.scopes[scope];
    if (!operations.length) continue;
    if(scope==='map'&&mapState){const result=countNativeUnitMapOperations(operations,mapState.fields,mapState.region,rule.maxApply);if(result.count<=0)return{rule,result:{count:0,reason:'map-region',scope:'map'}};count=Math.min(count,result.count);continue;}
    const bins = scopeBins(rule,context,scope), name = scopeName(rule,scope);
    if (!bins) return {rule,result:{ count: 0, reason: "missing-scope", scope:name }};
    const result = countBinRule(binRule(rule, operations), bins);
    if (!result.count) return {rule,result:{ ...result, scope:name }};
    count = Math.min(count, result.count);
  }
  if (count > 0 && count < rule.minApply)
    return {rule,result:{ count: 0, reason: "minimum" }};
  if (rule.maxApply > 0 && rule.maxApply <= INT32_MAX)
    count = Math.min(count, rule.maxApply);
  return {rule,result:{ count, reason: count ? "ready" : "resources" }};
}
export function countUnitRule(rule, context) {
  return prepareUnitRuleCount(rule,context).result;
}
export function runUnitRule(rule, context) {
  const prepared = prepareUnitRuleCount(rule,context);
  rule = prepared.rule;
  const result = prepared.result;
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
  const propertyView=prepareUnitPropertyView(rule,context);
  const mapState=mapRegionScope(rule)?mapRegionState(rule,context):null;
  const changes = [];
  for (const scope of scopes) {
    const operations = rule.scopes[scope];
    if (!operations.length) continue;
    if(scope==='map'&&mapState){
      const revisions=new Map(operations.map(op=>[op.resource,mapState.fields.get(op.resource).revision]));
      const write=applyNativeUnitMapOperations(operations,mapState.fields,mapState.region,result.count,{max:rule.maxApply});
      changes.push(...write.changes.map(change=>({...change,scope:'map'})));
      for(const[resource,revision]of revisions)if(mapState.fields.get(resource).revision!==revision)context.onMapChanged(resource,mapState.region,mapState.fields.get(resource));
      continue;
    }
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
  applyUnitPropertyView(propertyView,context);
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

const identity = value => typeof value === 'string' && /^[0-9a-f]{8}$/.test(value);
const hex = value => value.toString(16).padStart(8,'0');

export class NativeRuleChainError extends Error {
  constructor(rule, trace, cause) {
    super(`UnitRule chain stopped at ${rule}: ${cause.message}`,{cause});
    this.name = 'NativeRuleChainError';
    this.rule = rule;
    this.trace = trace;
  }
}

// Explicit immediate continuations only. This does not schedule a root, create
// an agent, choose connections, multiply branch counts or skip an unknown rule.
export function runUnitRuleChain(rules, root, context, {maxSteps=64}={}) {
  if (!rules || typeof rules !== 'object' || Array.isArray(rules) || !identity(root) ||
      !Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 4096)
    throw Error('Invalid native UnitRule chain or execution bound');
  const trace = [];
  let next = root;
  while (next !== '00000000') {
    try {
      if (trace.length >= maxSteps) throw Error('Native UnitRule chain execution bound reached');
      const rule = Object.hasOwn(rules,next) ? rules[next] : null;
      if (!rule || rule.id !== next) throw Error('Missing original continuation rule');
      if (!Array.isArray(rule.raw) || rule.raw.length !== 36 ||
          rule.raw[0] !== parseInt(next,16)) throw Error('Missing matching original chain header');
      for (const [branch,slot] of [['onSuccessRule',18],['onFailRule',22]]) {
        const target = rule[branch], count = rule.raw[slot], rawTarget = rule.raw[slot+1];
        if (!identity(target) || !Number.isInteger(rawTarget) || rawTarget < 0 || rawTarget > 0xffffffff ||
            target !== hex(rawTarget) || (target !== '00000000' && count !== 1))
          throw Error('Unsupported native continuation identity or branch count');
      }
      const result = runUnitRule(rule,context);
      trace.push({id:next,...result});
      if (!identity(result.nextRule)) throw Error('Native UnitRule write did not yield a continuation');
      next = result.nextRule;
    } catch (cause) {
      // Earlier native writes/events are retained. A partial chain is an error,
      // with its exact stopping identity and completed trace, never success.
      throw new NativeRuleChainError(next,trace,cause);
    }
  }
  return {trace};
}
