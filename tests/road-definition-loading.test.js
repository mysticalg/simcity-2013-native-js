import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NativeRoadDefinitionRegistry, nativeBuildRoadFamilyMembership, nativeRoadDefinitionPropertyContainer} from '../src/road-definition-registry.js';
import {nativeRoadRegistryGroupDeclarations, nativeLoadRoadDefinitionGroups} from '../src/road-definition-loading.js';
import {nativeRoadConnectionMask} from '../src/road-connection-mask.js';
import {nativeRoadEndpointPropertyContainer} from '../src/road-endpoint-settings.js';

const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const source = json('./fixtures/native-road-definition-loading.json');
const logicalBytes = readFileSync(new URL('../assets/rules/road-definition-properties.json', import.meta.url));
const visualBytes = readFileSync(new URL('../assets/rules/road-endpoint-properties.json', import.meta.url));
const logicalCatalog = JSON.parse(logicalBytes), visualCatalog = JSON.parse(visualBytes);
const resourceLabel = name => `00b1b104:${name.split(':').map(n => Number(n).toString(16).padStart(8, '0')).join(':')}`;

function runCase(row, installed = false) {
  const calls = [], containers = new Map();
  function make(name, identity, properties) {
    const inner = installed && name.includes(':') ?
      name.startsWith(`${0x40e0c400}:`) ? nativeRoadDefinitionPropertyContainer(logicalCatalog, resourceLabel(name)) :
        nativeRoadEndpointPropertyContainer(visualCatalog, resourceLabel(name)) :
      {get: id => properties[id.toString(16).padStart(8, '0')] ?? null};
    const container = {name, identity, get(id) {
      calls.push(['property', name, id.toString(16).padStart(8, '0')]);
      return inner.get(id);
    }};
    containers.set(name, container);
    return container;
  }
  const rootA = make('rootA', 0, row.rootA), rootB = make('rootB', 0, row.rootB);
  for (const [name, resource] of Object.entries(row.resources)) make(name, resource.identity, resource.properties);
  const service = {
    enumerate(group) {calls.push(['enumerate', group]); return row.enumerations[group] ? [...row.enumerations[group]] : null;},
    load(identity, group) {calls.push(['load', identity, group]); return containers.get(`${group}:${identity}`) ?? null;}
  };
  const registry = new NativeRoadDefinitionRegistry({definitions: [], families: row.initialFamilies ?? []});
  const getContext = () => {calls.push(['context']); return row.hostEnabled ? {notify() {calls.push(['notify']);}} : null;};
  function snapshot() {
    // Native refcounts are compared to retained logical/visual ownership. JS
    // uses garbage collection; it does not emulate addref/release timing.
    const refs = Object.fromEntries([...containers.keys()].map(name => [name, name.startsWith('root') ? 1 : 0]));
    const definitions = registry.definitions.map(record => {
      refs[record.logicalProperties.name]++;
      refs[record.properties.name]++;
      return {logical: record.logicalProperties.name, visual: record.properties.name,
        identity: record.identity, width: record.width, raw10: record.raw10, raw14: record.raw14};
    });
    return {families: registry.families, index: registry.familyIndex, rawFlag: registry.rawFlag,
      definitions, definitionIndex: registry.definitionIndex, refs};
  }
  function run(expected) {
    calls.length = 0;
    const declarations = nativeRoadRegistryGroupDeclarations(rootA, row.sameRoots ? rootA : rootB);
    nativeLoadRoadDefinitionGroups(registry, declarations.logical['09138114'], declarations.visual['09138114'], service, getContext, row.sortByte);
    nativeBuildRoadFamilyMembership(registry, getContext);
    assert.deepEqual(snapshot(), expected.expected);
    assert.deepEqual(calls, expected.callbacks);
  }
  run(row);
  if (row.repeat) run(row.repeat);
  return {registry, calls};
}

test('64 complete original loading sequences match sorting, failures, actual-container identity, fallback, duplicate map updates and repeated append', () => {
  assert.equal(source.cases.length, 64);
  for (const [i, row] of source.cases.entries()) {
    const before = structuredClone(row);
    try {runCase(row);} catch (error) {error.message = `original loading ${i}: ${error.message}`; throw error;}
    assert.deepEqual(row, before);
  }
});

test('installed resource loading pairs 108 visual definitions, retains 46 source fallbacks, then produces all 154 original connection masks', () => {
  assert.equal(createHash('sha256').update(logicalBytes).digest('hex'), source.logicalCatalogSha256);
  assert.equal(createHash('sha256').update(visualBytes).digest('hex'), source.visualCatalogSha256);
  const {registry, calls} = runCase(source.installed, true);
  assert.equal(registry.getDefinitionCount(), 154);
  assert.equal(registry.getFamilyCount(), 97);
  assert.equal(registry.definitions.filter(row => row.logicalProperties !== row.properties).length, 108);
  assert.equal(registry.definitions.filter(row => row.logicalProperties === row.properties).length, 46);
  assert.equal(source.installedMasks.length, 154);
  for (const row of source.installedMasks) {
    calls.length = 0;
    assert.deepEqual(nativeRoadConnectionMask(registry, registry.get(row.index).properties), row.expected, `kind ${row.index}`);
    assert.deepEqual(calls, row.callbacks);
  }
});

test('same root pointer deliberately leaves visual declarations empty and does not reread it', () => {
  const calls = [], root = {get(id) {calls.push(id); return {type: 32, flags: 0x10, value: [[1, 2, 3]]};}};
  const declarations = nativeRoadRegistryGroupDeclarations(root, root);
  assert.deepEqual(calls, [0x07e0ac01, 0x0a30a557, 0x09138114, 0x09138115]);
  assert.deepEqual(Object.values(declarations.visual), [[], [], [], []]);
  assert.deepEqual(declarations.logical['09138114'], [[1, 2, 3]]);
});

test('loader requires resource/host bindings and rejects malformed enumerations without manufacturing definitions', () => {
  const registry = new NativeRoadDefinitionRegistry({definitions: []});
  assert.throws(() => nativeLoadRoadDefinitionGroups(registry, [], [], null, () => null, 0), /resource service/);
  const service = {enumerate: () => [NaN], load() {throw Error('unreachable');}};
  assert.throws(() => nativeLoadRoadDefinitionGroups(registry, [[0, 0, 7]], [], service, () => null, 0), /enumerated resource/);
  assert.deepEqual(registry.definitions, []);
  assert.throws(() => nativeLoadRoadDefinitionGroups(registry, [[0, 7]], [], service, () => null, 0), /Key array/);
});
