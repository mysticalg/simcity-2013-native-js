import {createFreshNativeRegionalUnit} from './native-regional-creation.js';
import {nativeSpawnUnitTransform} from './unit-spawn-transform.js';
import {unitNormalizedInitialPosition} from './city-transport-runtime.js';

const word = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const finite = value => Number.isFinite(value) && Number.isFinite(Math.fround(value));
const floatWord = value => {
  const bytes = new DataView(new ArrayBuffer(4));
  bytes.setUint32(0, value, true);
  return bytes.getFloat32(0, true);
};

function sourceRecord(city, unitIndex) {
  const hidden = city?.nativeHidden;
  const record = hidden?.records.get(unitIndex);
  const reference = record?.root.runtime.reference;
  if (record?.definition !== 'unit-e5b99030' || !reference || reference.slot !== unitIndex || hidden.get(reference) !== record) {
    throw Error('Actual current regional marker Unit required');
  }
  return record;
}

function markerRule(definitions, id, expectedFlags) {
  const rule = definitions?.rules?.[id];
  const raw = rule?.raw;
  if (!Array.isArray(raw) || raw.length !== 36 || !raw.every(word) || raw[0] !== parseInt(id, 16) ||
      raw[1] !== expectedFlags || rule.id !== id || rule.minApply !== 1 || rule.maxApply !== 1 ||
      raw[15] !== 1 || raw[16] !== 1 || rule.fromBinCount || rule.fromBinOperations?.length ||
      rule.localControl || rule.controlTailWords?.some(Boolean) || rule.propertyOperations?.length ||
      rule.agentTests?.length || rule.transports?.length || rule.successEvents?.length || rule.failureEvents?.length ||
      ['local', 'nearby', 'map', 'global'].some(scope => rule.scopes?.[scope]?.length !== 0)) {
    throw Error('Original shipped regional marker birth/deletion program required');
  }
  return rule;
}

// The selected 15A83166 -> BA84F7FC -> 61F84E7B marker program.
// Eligibility is exactly one for these resource/control-free declarations.
// Its scheduler, successful-rule observers/cache bookkeeping, placement
// interfaces and deferred deletion retain their existing actual owners.
export function nativeRunRegionalMarkerBirth({city, core, unitIndex, maps, constructorState={normalizedPosition:unitNormalizedInitialPosition}, owners}) {
  const source = sourceRecord(city, unitIndex);
  const hidden = city.nativeHidden;
  const definitions = hidden.definitions;
  const first = markerRule(definitions, '15a83166', 0x00100001);
  const second = markerRule(definitions, 'ba84f7fc', 0x00100000);
  const deletion = markerRule(definitions, '61f84e7b', 0x30000000);
  if (first.onSuccessRule !== second.id || second.onSuccessRule !== deletion.id || deletion.onSuccessRule !== '00000000' ||
      first.raw[18] !== 1 || second.raw[18] !== 1 || deletion.raw[18] !== 1 ||
      !word(core?.word17a0) || !Number.isInteger(core.busy) || core.busy < 0 || core.busy > 255 || !Array.isArray(core.handlers) ||
      hidden.pool !== city.nativeUnits?.pool || maps?.format !== 1 ||
      !Array.isArray(maps.playArea) || maps.playArea.length !== 6 || !maps.playArea.every(finite) ||
      !Array.isArray(maps.bounds) || maps.bounds.length !== 2 || maps.bounds.some(value => !Number.isInteger(value) || value <= 0) ||
      !maps.sites?.some(site => site.key === hidden.site.key) ||
      !Array.isArray(constructorState?.normalizedPosition) || constructorState.normalizedPosition.length !== 2 || !constructorState.normalizedPosition.every(finite) ||
      !owners || typeof owners.beforeSuccessAction !== 'function' || typeof owners.requestDeletion !== 'function' ||
      !owners.creation || ['journalCreated', 'registerHandlers', 'publishSpatial', 'afterPlacement'].some(name => typeof owners.creation[name] !== 'function') ||
      ['beforeCreation', 'afterCreation'].some(name => !Array.isArray(owners.creation[name]) || owners.creation[name].some(callback => typeof callback !== 'function'))) {
    throw Error('Original marker continuation, first PlayCell, constructor state and action owners required');
  }
  const firstCell = maps.playArea.map(Math.fround);
  firstCell[3] = Math.fround(Math.fround(Math.fround(maps.playArea[3] - maps.playArea[0]) / maps.bounds[0]) + Math.fround(maps.playArea[0]));
  firstCell[4] = Math.fround(Math.fround(Math.fround(maps.playArea[4] - maps.playArea[1]) / maps.bounds[1]) + Math.fround(maps.playArea[1]));
  const plans = [first, second].map(rule => {
    const definition = 'unit-' + rule.raw[26].toString(16).padStart(8, '0');
    const target = definitions.assets[definition];
    const offset = rule.raw.slice(27, 30).map(floatWord);
    if (!target || !finite(target.spawnSize) || !offset.every(finite)) throw Error('Original birth target size and offsets required');
    return {rule, definition, offset, targetSize: target.spawnSize};
  });
  const reference = {...source.root.runtime.reference};
  const created = [];
  for (const plan of plans) {
    owners.beforeSuccessAction(source, plan.rule, 1);
    const transform = nativeSpawnUnitTransform(source.transform, plan.offset, plan.targetSize, firstCell);
    const result = createFreshNativeRegionalUnit({
      city, hidden, core, definition: plan.definition, transform,
      initialNormalizedPosition: constructorState.normalizedPosition, playArea:maps.playArea, creationTick: core.word17a0,
      owners: owners.creation,
    });
    created.push({rule: plan.rule.id, definition: plan.definition, result});
    if (hidden.get(reference) !== source) return {ok: false, reason: 'unit-reference', created};
  }
  owners.beforeSuccessAction(source, deletion, 1);
  owners.requestDeletion(source, reference);
  return {ok: true, sourceValid: hidden.get(reference) === source, created, deletionRequested: true};
}
