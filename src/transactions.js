import {ResourceBins,INT32_MAX} from './bin-rules.js';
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
