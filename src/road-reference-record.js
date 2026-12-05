const word = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
function key(properties, identity) {
  const value = properties.get(identity);
  if (value === null) return null;
  if (!Number.isInteger(value?.type) || value.type < 0 || value.type > 0xffff)
    throw Error('Original typed reference property required');
  if (value.type !== 32) return null;
  if (!Number.isInteger(value.flags) || value.flags < 0 || value.flags > 0xffff)
    throw Error('Original reference property flags required');
  const result = value.flags & 0x30 ? value.value?.[0] : value.value;
  if (!Array.isArray(result) || result.length !== 3 || !result.every(word))
    throw Error('Original reference Key required');
  return result;
}
function validLogical(logical) {
  if (!word(logical?.identity) || typeof logical.get !== 'function')
    throw Error('Original logical reference container and identity required');
}

// Complete 00606f30, the separate 20-byte registry record.
export function nativeRoadReferenceRecord() {
  return {logicalProperties: null, properties: null, identity: 0, rawC: 0, raw10: 0};
}

// Complete 00606f50. The first property supplies Key word three; the second
// supplies word one. A failed second getter retains raw10, rather than resetting.
export function nativeFinalizeRoadReferenceRecord(record) {
  const logical = record?.logicalProperties;
  validLogical(logical);
  record.identity = logical.identity;
  const first = key(logical, 0x08ec6e64);
  record.rawC = first === null ? 0 : first[2];
  const second = key(logical, 0x08a16042);
  if (second !== null) record.raw10 = second[0];
  return record;
}

// Complete 00431780 result for a supplied container group (+10). Only groups
// whose two high bits are 01 inherit partial fields; zero copies the full group.
export function nativeResolveRoadPropertyGroup(sourceGroup, group) {
  if (!word(sourceGroup) || !word(group)) throw Error('Original unsigned resource groups required');
  if (group === 0) return sourceGroup;
  if ((group >>> 30) !== 1) return group;
  let result = group;
  if (!(result & 0x00ff0000)) result = (result ^ ((result ^ sourceGroup) & 0x00ff0000)) >>> 0;
  if (!(result & 0x3f000000) && !((result ^ sourceGroup) & 0x00ff0000))
    result = (result ^ ((result ^ sourceGroup) & 0x3f000000)) >>> 0;
  if (!(result & 0x0000ff00)) result = (result ^ ((result ^ sourceGroup) & 0x0000ff00)) >>> 0;
  if ((result & 0xff) === 0xff) result = (result ^ ((result ^ sourceGroup) & 0xff)) >>> 0;
  return result;
}

// Complete 005f2650 with 00432200/00431780's consumed resolved-Key behavior.
// Unlike path loading, explicit overrides take precedence over the group list.
// A failed override does not retry the default group. JS retains the resulting
// reference; native addref/release timing is not emulated.
export function nativeBindRoadReferenceVisual(logical, groupIndex, visualGroups, service) {
  validLogical(logical);
  if (!Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex > 100000 ||
      !Array.isArray(visualGroups) || visualGroups.length > 100000 ||
      !visualGroups.every(row => Array.isArray(row) && row.length === 3 && row.every(word)) ||
      typeof service?.load !== 'function')
    throw Error('Original visual group index, Keys and resource service required');
  const override = key(logical, 0x08e17ed7);
  let identity, group;
  if (override !== null) {
    identity = override[0];
    group = nativeResolveRoadPropertyGroup(logical.group, override[2]);
  } else if (groupIndex < visualGroups.length && visualGroups[groupIndex][2] !== 0) {
    identity = logical.identity;
    group = visualGroups[groupIndex][2];
  } else return {properties: logical, loaded: false};
  const properties = service.load(identity, group);
  if (properties === null) return {properties: logical, loaded: false};
  if (typeof properties?.get !== 'function') throw Error('Original loaded reference visual required');
  return {properties, loaded: true};
}

// Limited original property bridge for both sides of the reference class.
// No unit simulation, graphics payload or unsupported field is implied.
export function nativeRoadReferencePropertyContainer(catalog, resource) {
  const fields = ['08ec6e64', '08a16042', '08e17ed7'];
  if (catalog?.format !== 1 || !fields.every(field => catalog.fields?.includes(field)) ||
      !Object.hasOwn(catalog.definitions ?? {}, resource) || Object.hasOwn(catalog.unresolved ?? {}, resource))
    throw Error('Recovered original reference property definition required');
  const parts = resource.split(':'), group = Number.parseInt(parts[1], 16), identity = Number.parseInt(parts[2], 16);
  if (!word(group) || !word(identity) || !catalog.namespaces?.includes(parts[1]))
    throw Error('Recovered original reference property namespace required');
  return {identity, group, get(property) {
    if (!word(property)) throw Error('Original reference property identity required');
    const name = property.toString(16).padStart(8, '0');
    if (!fields.includes(name)) throw Error('Reference property has not been recovered');
    return catalog.definitions[resource][name] ?? null;
  }};
}
