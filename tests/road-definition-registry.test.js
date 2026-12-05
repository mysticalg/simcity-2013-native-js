import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NativeRoadDefinitionRegistry, nativeBuildRoadFamilyMembership, nativeRoadDefinitionPropertyContainer} from '../src/road-definition-registry.js';
import {nativeRoadConnectionMask} from '../src/road-connection-mask.js';
import {nativeRoadEndpointPropertyContainer} from '../src/road-endpoint-settings.js';

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const source = json('./fixtures/native-road-family-membership.json');
const logicalBytes = readFileSync(new URL('../assets/rules/road-definition-properties.json', import.meta.url));
const logical = JSON.parse(logicalBytes);
const snapshot = registry => ({families: registry.families, index: registry.familyIndex, rawFlag: registry.rawFlag});
function runCase(row, installed = false) {
  const calls = [], definitions = row.definitions.map((value, index) => {
    const container = installed ? nativeRoadDefinitionPropertyContainer(logical, row.resources[index]) : {get: () => value};
    return {logicalProperties: {get(identity) {
      assert.equal(identity, 0x0d6498e8);
      calls.push(['property', index]);
      return container.get(identity);
    }}};
  });
  const registry = new NativeRoadDefinitionRegistry({definitions, families: row.initialFamilies, rawFlag: row.rawFlag});
  const getContext = () => {calls.push(['context']); return row.hostEnabled ? {notify() {calls.push(['notify']);}} : null;};
  nativeBuildRoadFamilyMembership(registry, getContext);
  assert.deepEqual(snapshot(registry), row.expected);
  assert.deepEqual(calls, row.callbacks);
  assert.equal(registry.getDefinitionCount(), definitions.length);
  assert.equal(registry.getFamilyCount(), row.expected.families.length);
  for (let i = 0; i < definitions.length; i++) assert.equal(registry.get(i), definitions[i]);
  for (let i = 0; i < registry.getFamilyCount(); i++) assert.equal(registry.getFamily(i), registry.families[i]);
  assert.deepEqual(row.queries.map(identity => registry.findFamily(identity)), row.lookups);
  if (row.repeat) {
    calls.length = 0;
    nativeBuildRoadFamilyMembership(registry, getContext);
    assert.deepEqual(snapshot(registry), row.repeat.expected);
    assert.deepEqual(calls, row.repeat.callbacks);
  }
  return registry;
}

test('129 complete original family constructions match memberships, unsigned lookup, retained masks, duplicates and notifications', () => {
  assert.equal(source.cases.length, 129);
  for (const [i, row] of source.cases.entries()) {
    const before = structuredClone(row);
    try {runCase(row);} catch (error) {error.message = `original family case ${i}: ${error.message}`; throw error;}
    assert.deepEqual(row, before);
  }
});

test('154 inherited installed definitions produce native family masks; 111 actual visual declarations compose through actual registry methods', () => {
  assert.equal(createHash('sha256').update(logicalBytes).digest('hex'), source.logicalCatalogSha256);
  assert.equal(source.installed.resources.length, 154);
  assert.equal(Object.keys(logical.unresolved).length, 0);
  const registry = runCase(source.installed, true);
  assert.equal(registry.getFamilyCount(), 97);
  const bytes = readFileSync(new URL('../assets/rules/road-endpoint-properties.json', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), source.visualCatalogSha256);
  const visual = JSON.parse(bytes);
  assert.equal(source.installedMasks.length, 111);
  for (const row of source.installedMasks) {
    const calls = [], container = nativeRoadEndpointPropertyContainer(visual, row.resource);
    const properties = {get(identity) {calls.push(['property', identity.toString(16).padStart(8, '0')]); return container.get(identity);}};
    assert.deepEqual(nativeRoadConnectionMask(registry, properties), row.expected, row.resource);
    assert.deepEqual(calls, row.callbacks);
  }
  // This selected logical namespace declares no membership for this reference.
  // That is not evidence that installed game files are missing.
  assert.equal(registry.findFamily(0xfdb341d7), -1);
});

test('the original 256-kind mask limit still creates higher-index families and sends notifications', () => {
  const row = source.cases.at(-1), registry = runCase(row);
  assert.equal(row.definitions.length, 257);
  assert.deepEqual(registry.families, [{identity: 0xdeadbeef, mask: Array(8).fill(0)}]);
  assert.equal(registry.findFamily(0xdeadbeef), 0);
  assert.deepEqual(row.callbacks.slice(-3), [['context'], ['context'], ['notify']]);
});

test('registry input guards reject unknown fields and invalid indices without pretending absent data is complete', () => {
  const resource = source.installed.resources[0], properties = nativeRoadDefinitionPropertyContainer(logical, resource);
  assert.throws(() => properties.get(0x0ea241ea), /not been recovered/);
  assert.throws(() => nativeRoadDefinitionPropertyContainer(logical, 'not-a-resource'), /definition required/);
  assert.throws(() => new NativeRoadDefinitionRegistry({definitions: [{}]}), /logical road definitions/);
  assert.throws(() => new NativeRoadDefinitionRegistry({definitions: [], families: [{identity: 1, mask: [1]}]}), /eight-word masks/);
  const registry = new NativeRoadDefinitionRegistry({definitions: [{logicalProperties: null}]});
  nativeBuildRoadFamilyMembership(registry, () => null);
  assert.deepEqual(registry.families, []);
  assert.throws(() => registry.get(1), /out of range/);
  assert.throws(() => registry.getFamily(0), /out of range/);
  assert.throws(() => registry.findFamily(-1), /identity required/);
  assert.throws(() => nativeBuildRoadFamilyMembership(registry), /host-context provider/);
});
