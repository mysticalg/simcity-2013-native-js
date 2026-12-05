import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {City} from '../src/simulation.js';
import {createRegionServer} from '../server/app.js';
import {encodeSnapshot} from '../server/snapshots.js';
import {mergeSnapshot} from '../src/snapshots.js';
const json = file => JSON.parse(readFileSync('assets/' + file));
const catalog = json('catalog.json'), rules = json('rules/economy.json'), roadTypes = json('roads/catalog.json'),
  trafficRules = json('roads/traffic-runtime.json'), secondary = json('rules/secondary-runtime.json');
const expected = [['4722ab8d', 'Bus Terminal', 45000, 750, [192, 192]], ['919d2e2c', 'Park and Ride', 400, 30, [48, 48]]];
function make() {
  const city = new City(catalog, rules, {roadTypes, trafficRules});
  city.roads = [{id: 0, a: {x: 0, y: -1024}, b: {x: 0, y: 1024}, gateway: true, sourceEntry: 0x13e5fc33}];
  city.recompute(); return city;
}
test('bus inventory retains original terminal garage, Park and Ride footprint, source prices and old default selection', () => {
  assert.deepEqual(catalog.filter(a => a.category === 'civic' && a.buildGroup === 'Mass Transit').map(a => a.unitId), ['0403377d', '4722ab8d', '919d2e2c']);
  for (const [id, name, cost, upkeep, size] of expected) {
    const asset = catalog.find(a => a.unitId === id);
    assert.equal(asset.name, name); assert.equal(asset.buildGroup, 'Mass Transit');
    assert.equal(asset.buildCost, cost); assert.equal(asset.upkeep, upkeep); assert.deepEqual(asset.size, size);
    assert.ok(readFileSync('assets/' + asset.thumbnail).length > 100);
  }
  const terminal = catalog.find(a => a.unitId === '4722ab8d');
  assert.deepEqual(terminal.attachments, ['e608d9da-e608d9da']);
  assert.deepEqual(secondary.assets[terminal.id], [{asset: 'e608d9da-e608d9da', offset: [70.5999984741211, -15.539999961853027, 0], angle: 90, rotation: null, chance: 1, connected: true}]);
});
test('original transit construction preflight includes the garage debit and preserves identities through compact snapshots', () => {
  for (const [id, , , upkeep] of expected) {
    const city = make(), asset = catalog.find(a => a.unitId === id), point = {x: id === '919d2e2c' ? 40 : 112, y: -400};
    city.cash = asset.buildCost - 1; const before = city.serialize();
    assert.equal(city.plop(point, 'civic', 0, asset.id).ok, false); assert.equal(city.serialize(), before);
    city.cash = asset.buildCost; const result = city.plop(point, 'civic', 0, asset.id);
    assert.equal(result.ok, true, result.message); assert.equal(city.cash, 0); assert.equal(city.stats.expenses, upkeep);
    const full = encodeSnapshot(JSON.parse(city.serialize())), delta = encodeSnapshot(JSON.parse(city.serialize()), full.layoutKey), restored = make();
    restored.restore(mergeSnapshot(delta, full).state);
    assert.equal(restored.lots[0].asset, asset.id); assert.equal(restored.stats.expenses, upkeep);
  }
});
test('an explicit shared batch saves both transit identities and does not charge again on retry', async () => {
  const city = make(); city.cash = 1000000;
  const app = await createRegionServer(); await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  try {
    const session = app.store.createSession(); assert.equal(app.store.claim('cape-trinity', 1027, session.guest, city.serialize()).ok, true);
    const base = 'http://127.0.0.1:' + app.server.address().port;
    const actions = expected.map(([id], i) => ({type: 'plop', point: {x: id === '919d2e2c' ? 40 : 112, y: -400 + i * 800}, category: 'civic', rotation: 0, asset: catalog.find(a => a.unitId === id).id}));
    const body = {id: 'original_bus_inventory', revision: 0, type: 'batch', actions};
    const request = () => fetch(base + '/api/regions/cape-trinity/cities/1027/commands', {method: 'POST', headers: {Origin: base, Cookie: 'simcity_session=' + session.secret, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const result = await (await request()).json(); assert.equal(result.ok, true, JSON.stringify(result));
    const saved = app.store.city('cape-trinity', 1027).state, state = JSON.parse(saved);
    assert.deepEqual(state.lots.map(row => row.asset), actions.map(row => row.asset)); assert.equal(state.cash, 954600);
    assert.equal((await (await request()).json()).revision, result.revision); assert.equal(app.store.city('cape-trinity', 1027).state, saved);
  } finally {await app.close();}
});
