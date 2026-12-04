import {ResourceBins, INT32_MAX} from './bin-rules.js';

const validAmount = value => Number.isInteger(value) && value >= 0 && value <= INT32_MAX;
const keyFor = id => {
  if (!Number.isInteger(id) || id < 0 || id > 0xffffffff) throw Error('Invalid original global resource ID');
  return id.toString(16).padStart(8,'0');
};

export function globalBinDeclaration(definitions, id) {
  const key = keyFor(id), rows = definitions?.resources?.[key];
  if (definitions?.format !== 1 || !Array.isArray(rows) || !rows.length)
    throw Error(`Missing original global-bin declaration ${key}`);
  for (const row of rows)
    if (!validAmount(row.capacity) || !validAmount(row.amount) || row.amount > row.capacity ||
        !definitions.bundles?.[row.bundle]) throw Error('Invalid original global-bin declaration');
  if (new Set(rows.map(row => row.capacity)).size !== 1 || new Set(rows.map(row => row.amount)).size !== 1)
    throw Error(`Conflicting original global-bin declarations ${key}`);
  return {capacity:rows[0].capacity, amount:rows[0].amount};
}

// Explicitly selected resources only. Do not turn a partial reconstruction into
// an apparently complete global bin set or replace missing observations with zero.
export function selectedGlobalBins(definitions, snapshot, resources) {
  if (snapshot?.format !== 1 || !snapshot.amounts || !Array.isArray(resources) || !resources.length ||
      new Set(resources).size !== resources.length)
    throw Error('Missing or invalid selected native global state');
  const entries = resources.map(id => {
    const key = keyFor(id), declaration = globalBinDeclaration(definitions,id);
    if (!Object.hasOwn(snapshot.amounts,key) || !validAmount(snapshot.amounts[key]))
      throw Error(`Missing or unsupported original global amount ${key}`);
    return [id,snapshot.amounts[key],declaration.capacity];
  });
  return new ResourceBins(entries);
}
