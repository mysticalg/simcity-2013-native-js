import {nativeRoadKeyArray} from './road-connection-mask.js';
import {nativeRoadDefinitionReferenceIndex} from './road-definition-record.js';

const word = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
const indexIn = (n, rows) => Number.isInteger(n) && n >= 0 && n < rows.length;
const maskValid = mask => Array.isArray(mask) && mask.length === 8 && mask.every(word);

// Logical storage for the primary 00d20ca0 registry. Native 24-byte definition
// records and 36-byte family records use separate deques. JS arrays replace
// their storage; no native allocation policy or resource ordering is inferred.
export class NativeRoadDefinitionRegistry {
  constructor({definitions, families = [], rawFlag = 0, definitionIndex = [], definitionFlag = 0, references = [], referenceEntries = [], referenceFlag = 0}) {
    if (!Array.isArray(definitions) || definitions.length > 100000 ||
        !definitions.every(row => row && (row.logicalProperties === null ||
          typeof row.logicalProperties?.get === 'function')))
      throw Error('Explicit original logical road definitions required');
    if (!Array.isArray(families) || families.length > 100000 ||
        !families.every(row => word(row?.identity) && maskValid(row.mask)) ||
        new Set(families.map(row => row.identity)).size !== families.length)
      throw Error('Unique original road families and eight-word masks required');
    if (!Number.isInteger(rawFlag) || rawFlag < 0 || rawFlag > 255)
      throw Error('Original registry byte required');
    if (!Array.isArray(references) || references.length > 100000 ||
        !references.every(row => row && (row.logicalProperties === null ||
          typeof row.logicalProperties?.get === 'function')))
      throw Error('Explicit original reference records required');
    this.definitions = [...definitions];
    this.families = families.map(row => ({identity: row.identity, mask: [...row.mask]}));
    this.familyIndex = this.families.map((row, index) => [row.identity, index])
      .sort((a, b) => a[0] - b[0]);
    this.rawFlag = rawFlag;
    nativeRoadDefinitionReferenceIndex(definitionIndex, definitionFlag, 0);
    nativeRoadDefinitionReferenceIndex(referenceEntries, referenceFlag, 0);
    this.definitionIndex = definitionIndex.map(row => [...row]);
    this.definitionFlag = definitionFlag;
    this.referenceEntries = referenceEntries.map(row => [...row]);
    this.referenceFlag = referenceFlag;
    this.references = [...references];
  }

  findReference(identity) { // 005f8060, +58
    // The constructor validates this map once; original loader mutations retain
    // its sorted/unique invariant. Do not rescan all records for each lookup.
    if (!word(identity)) throw Error('Original reference identity required');
    let first = 0, count = this.referenceEntries.length;
    while (count > 0) {
      const half = count >>> 1, middle = first + half;
      if (this.referenceEntries[middle][0] < identity) {first = middle + 1; count -= half + 1;}
      else count = half;
    }
    return first < this.referenceEntries.length && this.referenceEntries[first][0] === identity
      ? this.referenceEntries[first][1] : -1;
  }
  getReferenceCount() { return this.references.length; } // 005f7520, +50
  getReference(index) { // 005f7540, +54
    if (!indexIn(index, this.references)) throw Error('Original reference record index out of range');
    return this.references[index];
  }

  getDefinitionCount() { return this.definitions.length; } // 005f7c00
  get(index) { // 005f7f50, +98
    if (!indexIn(index, this.definitions)) throw Error('Original definition index out of range');
    return this.definitions[index];
  }
  getFamilyCount() { return this.families.length; } // 005f7cc0
  getFamily(index) { // 005f7fd0, +b0
    if (!indexIn(index, this.families)) throw Error('Original family index out of range');
    return this.families[index];
  }
  lowerBound(identity) { // 004a9d20, unsigned ascending; rawFlag is unused.
    let first = 0, count = this.familyIndex.length;
    while (count > 0) {
      const half = count >> 1, middle = first + half;
      if (this.familyIndex[middle][0] < identity) {
        first = middle + 1;
        count -= half + 1;
      } else count = half;
    }
    return first;
  }
  findFamily(identity) { // 005f82e0, +b4
    if (!word(identity)) throw Error('Original family identity required');
    const i = this.lowerBound(identity);
    return i < this.familyIndex.length && this.familyIndex[i][0] === identity
      ? this.familyIndex[i][1] : -1;
  }
}

// The family-building phase 005f95d7..005f983f of 005f8d30, after definitions
// have been loaded. The resource loader and its enumeration order are separate.
// Existing families are retained and ORed; this phase does not clear them.
export function nativeBuildRoadFamilyMembership(registry, getHostContext) {
  if (!(registry instanceof NativeRoadDefinitionRegistry) || typeof getHostContext !== 'function')
    throw Error('Original definition registry and explicit host-context provider required');
  const count = registry.getDefinitionCount();
  for (let kind = 0; kind < count; kind++) {
    const keys = nativeRoadKeyArray(registry.get(kind).logicalProperties, 0x0d6498e8);
    for (const key of keys) {
      const identity = key[0], at = registry.lowerBound(identity);
      let index;
      if (at === registry.familyIndex.length || registry.familyIndex[at][0] !== identity) {
        index = registry.getFamilyCount();
        registry.familyIndex.splice(at, 0, [identity, index]);
        registry.families.push({identity: 0, mask: Array(8).fill(0)}); // 0060b0a0
      } else index = registry.familyIndex[at][1];
      const record = registry.getFamily(index);
      if (kind < 256) record.mask[kind >>> 5] =
        (record.mask[kind >>> 5] | (1 << (kind & 31))) >>> 0;
      record.identity = identity;
      if (getHostContext() !== null) {
        const context = getHostContext(); // Original service is fetched twice.
        if (typeof context?.notify !== 'function') throw Error('Original host notification interface required');
        context.notify(); // +c4, no arguments
      }
    }
  }
  return registry;
}

// A narrow bridge: unsupported fields throw, rather than pretending a complete
// original property container was recovered. Resource identity is not a kind ID.
export function nativeRoadDefinitionPropertyContainer(catalog, resource) {
  const fields = ['0d6498e8', '09e6794c', '0e76a7e2', '0e76a7e3',
    '0ddee949','0ddee941','0fe3c19e','0e028a11','0eb861de','0eb86175',
    '0dd1bbb6','0dca1538','0e712cf4','105bd71c'];
  if (catalog?.format !== 1 || catalog.namespace !== '40e0c400' ||
      !fields.every(field => catalog.fields?.includes(field)) ||
      !Object.hasOwn(catalog.definitions ?? {}, resource) ||
      Object.hasOwn(catalog.unresolved ?? {}, resource))
    throw Error('Recovered original logical transport definition required');
  const definition = catalog.definitions[resource];
  return {identity: Number.parseInt(resource.split(':')[2], 16), get(identity) {
    if (!word(identity)) throw Error('Original logical property identity required');
    const name = identity.toString(16).padStart(8, '0');
    if (!fields.includes(name) || !catalog.fields.includes(name)) throw Error('Logical transport property has not been recovered');
    return definition[name] ?? null;
  }};
}
