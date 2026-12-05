import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NativeRoadDefinitionRegistry, nativeBuildRoadFamilyMembership, nativeRoadDefinitionPropertyContainer} from '../src/road-definition-registry.js';
import {nativeRoadRegistryGroupDeclarations, nativeLoadRoadReferenceGroups, nativeLoadRoadDefinitionGroups} from '../src/road-definition-loading.js';
import {nativeRoadReferencePropertyContainer} from '../src/road-reference-record.js';
import {nativeRoadEndpointPropertyContainer} from '../src/road-endpoint-settings.js';
import {nativeRoadConnectionMask} from '../src/road-connection-mask.js';

const json = name => JSON.parse(readFileSync(new URL(name, import.meta.url)));
const source = json('./fixtures/native-road-reference-loading.json');
const names = ['road-reference-properties.json', 'road-definition-properties.json', 'road-endpoint-properties.json'];
const bytes = names.map(name => readFileSync(new URL(`../assets/rules/${name}`, import.meta.url)));
const [referenceCatalog, logicalCatalog, visualCatalog] = bytes.map(data => JSON.parse(data));
const label = name => `00b1b104:${name.split(':').map(n => Number(n).toString(16).padStart(8, '0')).join(':')}`;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function runCase(row, installed = false) {
  const calls = [], containers = new Map();
  function make(name, resource) {
    const group = resource.group ?? Number(name.split(':')[0]);
    let inner;
    if (installed && name.includes(':')) {
      inner = group === 0x40e0c100 || group === 0x40e1c100 ?
        nativeRoadReferencePropertyContainer(referenceCatalog, label(name)) :
        group === 0x40e0c400 ? nativeRoadDefinitionPropertyContainer(logicalCatalog, label(name)) :
          nativeRoadEndpointPropertyContainer(visualCatalog, label(name));
    } else inner = {get: id => resource.properties[id.toString(16).padStart(8, '0')] ?? null};
    const container = {name, identity: resource.identity, group, get(id) {
      calls.push(['property', name, id.toString(16).padStart(8, '0')]);
      return inner.get(id);
    }};
    containers.set(name, container);
    return container;
  }
  const rootA = make('rootA', {identity: 0, properties: row.rootA});
  const rootB = make('rootB', {identity: 0, properties: row.rootB});
  for (const [name, resource] of Object.entries(row.resources)) make(name, resource);
  const registry = new NativeRoadDefinitionRegistry({definitions: []});
  const service = {
    enumerate(group) {calls.push(['enumerate', group]); return Object.hasOwn(row.enumerations, group) ? [...row.enumerations[group]] : null;},
    load(identity, group) {calls.push(['load', identity, group]); return containers.get(`${group}:${identity}`) ?? null;}
  };
  const getContext = () => {calls.push(['context']); return row.hostEnabled ? {notify() {calls.push(['notify']);}} : null;};
  function snapshot() {
    const refs = Object.fromEntries([...containers.keys()].map(name => [name, name.startsWith('root') ? 1 : 0]));
    function ownership(record) {refs[record.logicalProperties.name]++; refs[record.properties.name]++;}
    const references = registry.references.map(record => {ownership(record); return {
      logical: record.logicalProperties.name, visual: record.properties.name, identity: record.identity, rawC: record.rawC, raw10: record.raw10};});
    const definitions = registry.definitions.map(record => {ownership(record); return {
      logical: record.logicalProperties.name, visual: record.properties.name, identity: record.identity,
      width: record.width, raw10: record.raw10, raw14: record.raw14};});
    return {families: registry.families, index: registry.familyIndex, rawFlag: registry.rawFlag,
      definitions, definitionIndex: registry.definitionIndex, refs, references, referenceIndex: registry.referenceEntries};
  }
  function run(expected) {
    calls.length = 0;
    const declarations = nativeRoadRegistryGroupDeclarations(rootA, row.sameRoots ? rootA : rootB);
    nativeLoadRoadReferenceGroups(registry, declarations.logical['07e0ac01'], declarations.visual['07e0ac01'], service, getContext);
    nativeLoadRoadDefinitionGroups(registry, declarations.logical['09138114'], declarations.visual['09138114'], service, getContext, row.sortByte);
    nativeBuildRoadFamilyMembership(registry, getContext);
    assert.deepEqual(snapshot(), expected.expected);
    if (expected.callbacks) assert.deepEqual(calls, expected.callbacks);
    else {
      assert.equal(calls.length, expected.callbackCount);
      assert.equal(digest(calls), expected.callbacksSha256);
    }
    assert.equal(registry.getReferenceCount(), expected.expected.references.length);
    for (let i = 0; i < registry.getReferenceCount(); i++) assert.equal(registry.getReference(i), registry.references[i]);
    for (const [identity, index] of registry.referenceEntries) assert.equal(registry.findReference(identity), index);
    assert.deepEqual(registry.definitions.map(record => nativeRoadConnectionMask(registry, record.properties)), expected.masks);
  }
  run(row);
  if (row.repeat) run(row.repeat);
  return registry;
}

test('64 original first-class/path compositions match produced indices, visual overrides, zero groups, duplicate identities, reallocation and repeated appends', () => {
  assert.equal(source.cases.length, 64);
  for (const [i, row] of source.cases.entries()) {
    const before = structuredClone(row);
    try {runCase(row);} catch (error) {error.message = `original reference loading ${i}: ${error.message}`; throw error;}
    assert.deepEqual(row, before);
  }
});

test('5,799 installed records produce the original reference map used by all 154 path finalizers and connection masks', () => {
  for (let i = 0; i < names.length; i++) assert.equal(createHash('sha256').update(bytes[i]).digest('hex'), source.catalogSha256[names[i]]);
  assert.equal(Object.keys(referenceCatalog.definitions).length, 5880);
  assert.deepEqual(referenceCatalog.unresolved, {});
  const registry = runCase(source.installed, true);
  assert.equal(registry.getReferenceCount(), 5799);
  assert.equal(registry.references.filter(row => row.logicalProperties !== row.properties).length, 81);
  assert.equal(registry.getDefinitionCount(), 154);
  assert.equal(registry.getFamilyCount(), 97);
  const resolved = registry.findReference(932594546);
  assert.ok(resolved >= 0);
  assert.deepEqual([...new Set(registry.definitions.map(row => row.raw14))].sort((a, b) => a - b), [-1, resolved]);
  assert.equal(registry.getReference(resolved).identity, 932594546);
  assert.throws(() => registry.getReference(-1), /out of range/);
  assert.throws(() => registry.getReference(5799), /out of range/);
  // The public lookup uses the initialized map invariant and binary search,
  // avoiding an O(N) validation pass on every reference lookup.
  let reads = 0;
  const entries = registry.referenceEntries;
  registry.referenceEntries = new Proxy(entries, {get(target, key, receiver) {
    if (/^\d+$/.test(String(key))) reads++;
    return Reflect.get(target, key, receiver);
  }});
  for (let i = 0; i < 10; i++) {
    const [identity, index] = entries[i * 500];
    assert.equal(registry.findReference(identity), index);
  }
  assert.ok(reads < 160, `binary lookups consumed ${reads} entry reads`);
});

test('reference property bridge exposes identity/group and only its three recovered fields', () => {
  const resource = Object.keys(referenceCatalog.definitions)[0];
  const container = nativeRoadReferencePropertyContainer(referenceCatalog, resource);
  assert.equal(container.identity, Number.parseInt(resource.split(':')[2], 16));
  assert.equal(container.group, Number.parseInt(resource.split(':')[1], 16));
  assert.throws(() => container.get(0x12345678), /not been recovered/);
  assert.throws(() => nativeRoadReferencePropertyContainer(referenceCatalog, 'missing'), /definition required/);
});
