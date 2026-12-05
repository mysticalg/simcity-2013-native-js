import {nativeRoadKeyArray} from './road-connection-mask.js';
import {NativeRoadDefinitionRegistry} from './road-definition-registry.js';
import {nativeRoadDefinitionRecord, nativeFinalizeRoadDefinitionRecord} from './road-definition-record.js';
import {nativeRoadReferenceRecord, nativeFinalizeRoadReferenceRecord, nativeBindRoadReferenceVisual} from './road-reference-record.js';

const groups = ['07e0ac01', '0a30a557', '09138114', '09138115'];
const word = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

// Complete root-declaration prelude of 005f8d30. The same root pointer means
// no second read and empty visual declarations, not a copy of logical groups.
export function nativeRoadRegistryGroupDeclarations(logicalRoot, visualRoot) {
  const logical = {}, visual = {};
  for (const key of groups) logical[key] = nativeRoadKeyArray(logicalRoot, Number.parseInt(key, 16));
  for (const key of groups) visual[key] = [];
  if (visualRoot !== logicalRoot) for (const key of groups)
    visual[key] = nativeRoadKeyArray(visualRoot, Number.parseInt(key, 16));
  return {logical, visual};
}

function notify(getHostContext) {
  if (getHostContext() !== null) {
    const context = getHostContext();
    if (typeof context?.notify !== 'function') throw Error('Original host notification interface required');
    context.notify();
  }
}
function validateGroups(value) {
  // Reuse the exact consumed Key-array validation without another service read.
  nativeRoadKeyArray({get: () => ({type: 32, flags: 0x10, value})}, 0);
}
function writeIndex(entries, identity, index) { // 005de290 consumed map result
  let low = 0, high = entries.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (entries[middle][0] < identity) low = middle + 1;
    else high = middle;
  }
  if (low < entries.length && entries[low][0] === identity) entries[low][1] = index;
  else entries.splice(low, 0, [identity, index]);
}

// First registry-class phase 005f8e4a..005f908e. Enumeration order is kept;
// unlike the path phase, this phase has no sort-byte option or zero-group skip.
export function nativeLoadRoadReferenceGroups(registry, logicalGroups, visualGroups, service, getHostContext) {
  if (!(registry instanceof NativeRoadDefinitionRegistry) || typeof service?.enumerate !== 'function' ||
      typeof service?.load !== 'function' || typeof getHostContext !== 'function')
    throw Error('Original reference registry, resource service and host context required');
  validateGroups(logicalGroups);
  validateGroups(visualGroups);
  for (let groupIndex = 0; groupIndex < logicalGroups.length; groupIndex++) {
    const group = logicalGroups[groupIndex][2], identities = service.enumerate(group);
    if (identities === null) continue;
    if (!Array.isArray(identities) || identities.length > 100000 || !identities.every(word))
      throw Error('Original enumerated reference identities required');
    for (const identity of identities) {
      const logical = service.load(identity, group);
      if (logical === null) continue;
      if (!word(logical?.identity) || typeof logical.get !== 'function')
        throw Error('Original loaded reference container and identity required');
      if (registry.references.length >= 100000) throw Error('Browser reference record capacity exceeded');
      writeIndex(registry.referenceEntries, identity, registry.references.length);
      const record = nativeRoadReferenceRecord();
      registry.references.push(record);
      record.logicalProperties = logical;
      record.properties = nativeBindRoadReferenceVisual(logical, groupIndex, visualGroups, service).properties;
      nativeFinalizeRoadReferenceRecord(record);
      notify(getHostContext);
    }
  }
  return registry;
}

// Path-definition loading phase 005f908e..005f934a. Other registry resource
// classes have their own loading phases; this function does not skip/replace
// them on a caller's behalf. Family construction runs separately after loading.
export function nativeLoadRoadDefinitionGroups(registry, logicalGroups, visualGroups,
    service, getHostContext, sortByte) {
  if (!(registry instanceof NativeRoadDefinitionRegistry) ||
      typeof service?.enumerate !== 'function' || typeof service?.load !== 'function' ||
      typeof getHostContext !== 'function' || !Number.isInteger(sortByte) || sortByte < 0 || sortByte > 255)
    throw Error('Original registry, resource service, host context and sort byte required');
  validateGroups(logicalGroups);
  validateGroups(visualGroups);
  for (let groupIndex = 0; groupIndex < logicalGroups.length; groupIndex++) {
    const group = logicalGroups[groupIndex][2];
    if (group === 0) continue;
    const identities = service.enumerate(group); // +30, null means lookup failed.
    if (identities === null) continue;
    if (!Array.isArray(identities) || identities.length > 100000 || !identities.every(word))
      throw Error('Original enumerated resource identities required');
    if (sortByte !== 0) identities.sort((a, b) => a - b); // 005f6080 result
    const visualGroup = groupIndex < visualGroups.length ? visualGroups[groupIndex][2] : 0;
    for (const identity of identities) {
      const logical = service.load(identity, group); // +2c
      if (logical === null) continue;
      if (!word(logical?.identity) || typeof logical.get !== 'function')
        throw Error('Original loaded logical container and identity required');
      if (registry.definitions.length >= 100000) throw Error('Browser road definition capacity exceeded');
      const index = registry.definitions.length;
      writeIndex(registry.definitionIndex, identity, index);
      const record = nativeRoadDefinitionRecord();
      registry.definitions.push(record);
      record.logicalProperties = logical;
      // The source uses container identity here, which can differ from the
      // enumerated lookup identity supplied by the resource service.
      record.properties = visualGroup !== 0 ? service.load(logical.identity, visualGroup) : null;
      if (record.properties === null) record.properties = logical;
      if (typeof record.properties?.get !== 'function') throw Error('Original loaded visual container required');
      nativeFinalizeRoadDefinitionRecord(record, registry);
      notify(getHostContext);
    }
  }
  return registry;
}
