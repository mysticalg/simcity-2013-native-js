import {nativeRoadKeyArray} from './road-connection-mask.js';
import {NativeRoadDefinitionRegistry} from './road-definition-registry.js';
import {nativeRoadDefinitionRecord, nativeFinalizeRoadDefinitionRecord} from './road-definition-record.js';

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
      let low = 0, high = registry.definitionIndex.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (registry.definitionIndex[middle][0] < identity) low = middle + 1;
        else high = middle;
      }
      if (low < registry.definitionIndex.length && registry.definitionIndex[low][0] === identity)
        registry.definitionIndex[low][1] = index;
      else registry.definitionIndex.splice(low, 0, [identity, index]);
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
