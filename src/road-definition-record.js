const f = Math.fround;
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const word = n => integer(n, 0, 0xffffffff);
const finite = n => Number.isFinite(n) && Number.isFinite(f(n));

// Complete 00609bb0. Callers must bind the actual logical and visual containers
// before finalization; an empty record is not an invented road definition.
export function nativeRoadDefinitionRecord() {
  return {logicalProperties: null, properties: null, identity: 0, width: 0, raw10: 0, raw14: -1};
}

function property(container, identity) {
  const value = container.get(identity);
  if (value !== null && !integer(value?.type, 0, 0xffff)) throw Error('Original typed road definition property required');
  return value;
}
function first(value) {
  if (!integer(value.flags, 0, 0xffff)) throw Error('Original road definition property flags required');
  return value.flags & 0x30 ? value.value?.[0] : value.value;
}
function float(value) {
  const number = first(value);
  if (!finite(number)) throw Error('Original finite road definition Float required');
  return f(number);
}

// Width portion of00609be0, shared by bounded readers that do not claim the
// separate cost-reference registry has been initialized.
export function nativeRoadDefinitionWidth(logical) {
  if (!word(logical?.identity) || typeof logical.get !== 'function')
    throw Error('Original logical property container and identity required');
  const value = property(logical, 0x09e6794c);
  return value?.type === 13 ? float(value) : 1;
}

// Complete 00609be0, including 00432130/00428c20's consumed Key result.
// The explicit registry argument supplies +58; the Key's other two words are
// copied by the source getter but do not select the lookup or its receiver.
export function nativeFinalizeRoadDefinitionRecord(record, registry) {
  const logical = record?.logicalProperties;
  if (!word(logical?.identity) || typeof logical.get !== 'function')
    throw Error('Original logical property container and identity required');
  record.identity = logical.identity;
  record.width = nativeRoadDefinitionWidth(logical); // d84cdc
  record.raw10 = 0;
  record.raw14 = -1;
  let value = property(logical, 0x0e76a7e2);
  if (value?.type === 13) {
    record.raw10 = float(value);
    if (record.raw10 > 0) { // cf7eec, strict comparison
      value = property(logical, 0x0e76a7e3);
      if (value?.type === 32) {
        const key = first(value);
        if (!Array.isArray(key) || key.length !== 3 || !key.every(word))
          throw Error('Original road definition Key required');
        if (typeof registry?.findReference !== 'function')
          throw Error('Original road definition reference registry required');
        const index = registry.findReference(key[0]);
        if (!integer(index, -0x80000000, 0x7fffffff)) throw Error('Original signed reference index required');
        record.raw14 = index;
      }
    }
  }
  return record;
}

// Complete 005f8060 with its 004a9d20 unsigned lower-bound search. Entries
// represent the original +90..+94 map in ascending identity order. They must
// be produced/bound explicitly; this does not invent resource registration.
export function nativeRoadDefinitionReferenceIndex(entries, rawFlag, identity) {
  if (!Array.isArray(entries) || entries.length > 100000 || !word(identity) ||
      !integer(rawFlag, 0, 255) || !entries.every((row, i) => Array.isArray(row) &&
        row.length === 2 && word(row[0]) && integer(row[1], -0x80000000, 0x7fffffff) &&
        (i === 0 || entries[i - 1][0] < row[0])))
    throw Error('Original sorted reference-index map, byte and identity required');
  let first = 0, count = entries.length;
  while (count > 0) {
    const half = count >> 1, middle = first + half;
    if (entries[middle][0] < identity) {first = middle + 1; count -= half + 1;}
    else count = half;
  }
  return first < entries.length && entries[first][0] === identity ? entries[first][1] : -1;
}
