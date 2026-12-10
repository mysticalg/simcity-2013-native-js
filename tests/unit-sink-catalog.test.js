import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeReadRoadPropertyArrays} from '../src/road-property-arrays.js';
import {nativeFinalizeSinkDefinition, nativeSinkDefinition} from '../src/sink-definition.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const catalogue = JSON.parse(read('assets/rules/unit-sink-bindings.json'));
const resourceInit = JSON.parse(read('assets/rules/resource-init.json'));
const regional = JSON.parse(read('assets/rules/regional-population.json'));
const construction = JSON.parse(read('assets/rules/residential-construction.json'));
const hex = value => value.toString(16).padStart(8, '0');
const nodes = new Map(Object.keys(catalogue.propertySets).map(key => [key, {}]));
const permitted = new Set([...catalogue.bindingFields, ...catalogue.sinkFields]);
for (const [key, node] of nodes) {
  node.identity = catalogue.propertySets[key].identity;
  node.getOwned = identity => {
    const field = hex(identity);
    assert.ok(permitted.has(field), `unsupported catalogue query ${field}`);
    const visited = new Set();
    for (let current = key; current !== null; current = catalogue.propertySets[current].parent) {
      assert.ok(!visited.has(current), `cyclic property inheritance ${current}`);
      visited.add(current);
      const record = catalogue.propertySets[current];
      assert.ok(record, `missing property container ${current}`);
      if (Object.hasOwn(record.properties, field))
        return {owner: nodes.get(current), value: record.properties[field]};
    }
    return null;
  };
  node.get = identity => node.getOwned(identity)?.value ?? null;
}

test('installed binding catalogue preserves all selected Unit layers and native array ownership', () => {
  assert.equal(catalogue.role, 'original-unit-sink-bindings');
  assert.deepEqual(catalogue.unresolved, {});
  for (const source of Object.values(catalogue.catalogues))
    assert.equal(createHash('sha256').update(read(source.file)).digest('hex'), source.sha256);
  const expected = {...resourceInit.assets, ...regional.resourceDefinitions.assets};
  assert.deepEqual(Object.keys(catalogue.assets), Object.keys(expected));
  let bindingCount = 0, inheritedArrays = 0, absentResourceArrays = 0;
  for (const [asset, profile] of Object.entries(expected)) {
    const actual = catalogue.assets[asset];
    assert.equal(actual.unit, profile.unit);
    assert.deepEqual(actual.layers.map(({core, bundle}) => ({core, bundle})),
      profile.layers.map(({core, bundle}) => ({core, bundle})));
    let offset = 0;
    for (const [layerIndex, layer] of actual.layers.entries()) {
      const result = nativeReadRoadPropertyArrays(nodes.get(layer.sourceResource), [
        {identity: 0x0a2725ce, type: 32}, {identity: 0x0a2725cf, type: 0x80000020},
        {identity: 0x0af38802, type: 0x80000020}
      ]);
      assert.equal(layer.bindingStart, offset);
      assert.equal(layer.bindingCount, result.count, `${asset}/${layerIndex}`);
      if (result.count && layer.arrayOwners[0] !== layer.sourceResource) inheritedArrays++;
      if (result.count && result.values[2] === null) absentResourceArrays++;
      for (let rowIndex = 0; rowIndex < result.count; rowIndex++) {
        const binding = actual.bindings[offset + rowIndex];
        assert.equal(binding.bindingIndex, offset + rowIndex);
        assert.equal(binding.layerIndex, layerIndex);
        assert.equal(binding.rowIndex, rowIndex);
        assert.equal(binding.sourceResource, layer.sourceResource);
        for (const [column, field] of ['sink', 'rule', 'resource'].entries()) {
          const key = result.values[column]?.[rowIndex] ?? null;
          assert.deepEqual(binding[field + 'Key'], key);
          assert.equal(binding[field + 'Id'], key?.[0] ?? null);
        }
        assert.equal(Object.hasOwn(binding, 'sinkIndex'), false);
      }
      offset += result.count;
    }
    assert.equal(actual.bindings.length, offset);
    bindingCount += offset;
  }
  assert.equal(bindingCount, 10184);
  assert.ok(inheritedArrays > 0, 'actual inherited arrays exercise owner binding');
  assert.ok(absentResourceArrays > 0, 'missing optional Keys retain null');
});

test('all recovered sinks execute the source finalizer with typed inheritance and explicit registry ownership', () => {
  const resourceIds = new Set(catalogue.referencedIds.resources);
  // Deliberately non-native test registration order. The catalogue carries raw
  // identities; the finalizer must use its caller's actual registry indices.
  const registry = new Map([...resourceIds].reverse().map((id, index) => [id, index + 17]));
  const seen = new Set();
  for (const [identity, sink] of Object.entries(catalogue.sinks)) {
    const logical = nodes.get(sink.logicalProperties);
    for (const [field, owner] of Object.entries(sink.propertyOwners))
      assert.equal(logical.getOwned(parseInt(field, 16))?.owner, nodes.get(owner));
    const record = nativeSinkDefinition();
    record.logicalProperties = logical;
    nativeFinalizeSinkDefinition(record, {findReference(id) {
      assert.ok(resourceIds.has(id), `missing raw resource identity ${hex(id)}`);
      seen.add(id);
      return registry.get(id);
    }});
    assert.equal(record.identity, parseInt(identity, 16));
    assert.ok(record.raw2c === -1 || [...registry.values()].includes(record.raw2c));
    for (const check of record.checks) assert.ok([...registry.values()].includes(check.index));
  }
  assert.equal(Object.keys(catalogue.sinks).length, 546);
  assert.ok(seen.size > 100);
  for (const [identity, container] of Object.entries(catalogue.propertySets)) {
    const source = catalogue.sources[identity];
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
    assert.ok(source.bytes > 0);
    assert.ok(catalogue.packagePriority.includes(source.package));
    assert.equal(container.resource, identity);
    if (container.parent !== null) assert.ok(nodes.has(container.parent));
  }
});

test('full ordered declarations retain the existing recovered construction binding offsets', () => {
  for (const [asset, profile] of Object.entries(construction.assets)) {
    const recovered = catalogue.assets[asset];
    assert.equal(recovered.bindings.length, profile.totalBindingCount);
    for (const expected of profile.bindings) {
      const binding = recovered.bindings[expected.bindingIndex];
      assert.equal(hex(binding.sinkId), expected.sink);
      assert.equal(hex(binding.ruleId), expected.rule);
      assert.equal(binding.resourceId, expected.keyResource);
      assert.equal(recovered.layers[binding.layerIndex].bundle, expected.bundle);
    }
  }
});
