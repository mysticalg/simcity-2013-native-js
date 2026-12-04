import {ResourceBins,INT32_MAX} from './bin-rules.js';
import {runUnitRule,AGENT_RESOURCE_FLAG} from './unit-rules.js';
const identity = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const amount = value => Number.isInteger(value) && value >= 0 && value <= INT32_MAX;

// Native CreateTransaction's declared-prototype branch only. This creates an
// independent inventory, not an agent, route, departure or delivery event.
export function createTransactionInventory(definitions, entry) {
  if (definitions?.format !== 1 || !identity(entry)) throw Error('Invalid native transport identity');
  const definition = definitions.transports?.[entry.toString(16).padStart(8,'0')];
  if (!definition || !identity(definition.handler) || !definition.handler || !Array.isArray(definition.bins))
    throw Error('Missing original transport prototype');
  if (!definition.bins.length) throw Error('Native output-derived transaction inventory remains unsupported');
  const seen = new Set();
  const entries = definition.bins.map(row => {
    if (!identity(row.resource) || !amount(row.amount) || !amount(row.capacity) ||
        row.amount > row.capacity || seen.has(row.resource)) throw Error('Invalid original transaction bin declaration');
    seen.add(row.resource);
    return [row.resource,row.amount,row.capacity];
  });
  return {entry,handler:definition.handler,bins:new ResourceBins(entries)};
}

// Explicit createAgent/load boundary. It binds a new declared inventory while
// executing the intact resource/control program; it does not send the result.
export function runCreateAgentRule(rule, context, definitions) {
  if (!rule || !Array.isArray(rule.raw) || rule.raw.length !== 36 ||
      rule.raw[1] !== AGENT_RESOURCE_FLAG || !identity(rule.transportId) || !rule.transportId ||
      rule.raw[34] !== rule.transportId || rule.minApply !== 1 || rule.maxApply !== 1 ||
      rule.raw[15] !== 1 || rule.raw[16] !== 1 ||
      rule.transports?.length !== 0 || rule.handlerId || rule.raw[35])
    throw Error('Unsupported native create-agent boundary');
  if (!context || typeof context !== 'object' || Array.isArray(context) || 'agent' in context)
    throw Error('Create-agent rule requires an unbound transaction context');
  const transaction = createTransactionInventory(definitions,rule.transportId);
  const program = structuredClone(rule);
  // Creation has been fulfilled above. The resource executor still checks every
  // remaining native action, flag, event, property and agent-test field.
  program.transportId = 0;
  program.raw[34] = 0;
  const bound = {...context,agent:transaction.bins};
  const result = runUnitRule(program,bound);
  if (Object.hasOwn(bound,'localFlags')) context.localFlags = bound.localFlags;
  return {...result,transaction:result.ok ? transaction : null};
}
