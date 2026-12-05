import {nativeReadRoadPropertyArrays} from './road-property-arrays.js';
const word = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
const signed = n => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff;
function scalar(properties, identity, type) {
  const value = properties.get(identity);
  if (value === null) return null;
  if (!Number.isInteger(value?.type) || value.type < 0 || value.type > 0xffff)
    throw Error('Original sink property type required');
  if (value.type !== type) return null;
  if (!Number.isInteger(value.flags) || value.flags < 0 || value.flags > 0xffff)
    throw Error('Original sink property flags required');
  const first = value.flags & 0x30 ? value.value?.[0] : value.value;
  if (type === 32) {
    if (!Array.isArray(first) || first.length !== 3 || !first.every(word)) throw Error('Original sink Key required');
  } else if (type === 1 ? !Number.isInteger(first) || first < 0 || first > 255 : !signed(first))
    throw Error('Original sink scalar value required');
  return first;
}
function lookup(registry, identity) {
  if (typeof registry?.findReference !== 'function') throw Error('Original sink reference registry required');
  const value = registry.findReference(identity);
  if (!signed(value)) throw Error('Original sink reference index required');
  return value;
}
function flags(properties, identities, values) {
  const read = nativeReadRoadPropertyArrays(properties, [
    {identity: identities, type: 9}, {identity: values, type: 0x80000001}
  ]);
  let tested = 0n, enabled = 0n;
  for (let i = 0; i < read.count; i++) {
    const index = read.values[0][i], value = read.values[1]?.[i] ?? null;
    if (!signed(index) || (value !== null && (!Number.isInteger(value) || value < 0 || value > 255)))
      throw Error('Original sink bit/byte arrays required');
    // a96c60 consumes CL and returns zero for shifts 64..255. It does not
    // clamp the authored Int32, so 256 aliases bit zero in the source.
    const shift = index & 255, bit = shift < 64 ? 1n << BigInt(shift) : 0n;
    tested |= bit;
    if (value === null || value !== 0) enabled |= bit;
  }
  return [Number(tested & 0xffffffffn), Number(tested >> 32n),
    Number(enabled & 0xffffffffn), Number(enabled >> 32n)];
}

// Consumed fields of complete 00623c40, a distinct 104-byte registry record.
// Native padding and uninitialized trailing storage are excluded.
export function nativeSinkDefinition() {
  return {logicalProperties: null, properties: null, identity: 0,
    rawC: Array(8).fill(0), raw2c: -1, masks: Array(8).fill(0),
    flag50: 0, flag51: 0, raw54: 0, checks: []};
}

// Complete 00623ca0 over explicit logical properties/reference registry.
// Array ownership/count rules execute via 00431fa0's translation. This builds
// the original sink definition; admission, scheduling and delivery are separate.
export function nativeFinalizeSinkDefinition(record, registry) {
  const properties = record?.logicalProperties;
  if (!word(properties?.identity) || typeof properties.get !== 'function' ||
      typeof properties.getOwned !== 'function' || !Array.isArray(record.rawC) || record.rawC.length !== 8 ||
      !Array.isArray(record.masks) || record.masks.length !== 8 || !Array.isArray(record.checks))
    throw Error('Original sink definition and owner-aware logical properties required');
  record.identity = properties.identity;
  let value = scalar(properties, 0x0a810f28, 32);
  if (value !== null) record.raw2c = lookup(registry, value[0]); // absent retains previous value
  record.rawC.fill(-1);
  const first = flags(properties, 0x0a810f29, 0x0a810f2a);
  const second = flags(properties, 0x0d539515, 0x0d539516);
  for (let i = 0; i < 4; i++) {record.masks[i] = first[i]; record.masks[i + 4] = second[i];}
  value = scalar(properties, 0x0b555629, 1); record.flag50 = value ?? 0;
  value = scalar(properties, 0x0da7921b, 1); record.flag51 = value ?? 0;
  value = scalar(properties, 0x0e7a94ff, 9); record.raw54 = value ?? 0;
  const arrays = nativeReadRoadPropertyArrays(properties, [
    {identity: 0x0d6727d0, type: 32}, {identity: 0x0d6727d1, type: 0x80000001},
    {identity: 0x0e31ba40, type: 0x80000001}
  ]);
  record.checks.length = 0;
  for (let i = 0; i < arrays.count; i++) {
    const key = arrays.values[0][i];
    if (!Array.isArray(key) || key.length !== 3 || !key.every(word)) throw Error('Original sink check Key required');
    const index = lookup(registry, key[0]);
    if (index < 0) continue;
    const low = arrays.values[1]?.[i] ?? 0, high = arrays.values[2]?.[i] ?? 0;
    if (![low, high].every(n => Number.isInteger(n) && n >= 0 && n <= 255)) throw Error('Original sink check bytes required');
    record.checks.push({index, flag0: low, flag1: high});
  }
  return record;
}
