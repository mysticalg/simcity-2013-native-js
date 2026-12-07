import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ResourceBins } from "../src/bin-rules.js";
import { runUnitRule } from "../src/unit-rules.js";
import { validateUnitEvents, prepareUnitEvents, emitUnitEvents,unitUIEventVisible } from "../src/unit-events.js";
const worker = JSON.parse(readFileSync(new URL("./fixtures/worker-minimum-rule.json", import.meta.url)));
const evidence = JSON.parse(readFileSync(new URL("../assets/rules/events.json", import.meta.url)));
const context = amount => ({ floatProperties: { "0a7917c8": 5 }, localFlags: 540672n,
  local: new ResourceBins([[0x1fd156b6, amount, 20]]) });

test("original worker threshold emits its decoded alert clear without consuming workers", () => {
  const original = JSON.stringify(worker), received = [], state = context(5);
  state.emitEvent = (event, metadata) => received.push({ event, metadata });
  const result = runUnitRule(worker, state);
  assert.equal(result.ok, true);
  assert.equal(result.applied, 1);
  assert.equal(result.nextRule, "607318d1");
  assert.equal(state.local.get(0x1fd156b6).amount, 5);
  assert.equal(received.length, 1);
  assert.deepEqual(received[0].event, worker.successEvents[0]);
  assert.equal(received[0].event.type, 2);
  assert.equal(received[0].event.flags, 4);
  assert.equal(received[0].event.value, 0x66682a6d);
  assert.equal(evidence.workerAlert.name, "AlertHelpWanted");
  assert.equal(received[0].event.value, parseInt(evidence.workerAlert.id, 16));
  assert.deepEqual(received[0].metadata, { rule: worker.id, success: true, applied: 1 });
  assert.equal(JSON.stringify(worker), original);
  const low = context(4), failed = runUnitRule(worker, low);
  assert.equal(failed.ok, false);
  assert.equal(failed.nextRule, "5bf091d6");
  assert.deepEqual(failed.events, []);
  assert.equal(low.local.get(0x1fd156b6).amount, 4);
});

test("missing receivers, opaque events and missing decoded tables fail before native writes", () => {
  for (const change of [r => r.successEvents[0].type = 6,
    r => r.successEvents[0].parameter = 1, r => delete r.successEvents]) {
    const rule = structuredClone(worker), state = context(5);
    change(rule);
    assert.throws(() => runUnitRule(rule, state), /native unit event/);
    assert.equal(state.local.get(0x1fd156b6).amount, 5);
    assert.equal(state.localFlags, 540672n);
  }
  const state = context(5);
  assert.throws(() => runUnitRule(worker, state), /event receiver/);
  assert.equal(state.local.get(0x1fd156b6).amount, 5);
});

test("independently named UI events preserve order at the isolated dispatch boundary", () => {
  const ui = evidence.matches.filter(row => row.kind === "uiEvent").slice(0, 2);
  const rule = { id: "isolated-event-boundary", raw: Array(36).fill(0),
    successEvents: ui.map(row => row.event), failureEvents: [] };
  rule.raw[21] = 2;
  const received = [], state = { emitEvent: event => received.push(event.value) };
  validateUnitEvents(rule);
  const batch = prepareUnitEvents(rule, true, 1, state);
  emitUnitEvents(batch, rule, true, 1, state);
  assert.deepEqual(received, ui.map(row => row.event.value));
  const multiple=prepareUnitEvents(rule,true,20,state);assert.equal(multiple.length,ui.length,'native callback emits each UI record once per successful batch');
});

test('worker UI-event flags match 64 executions of the current native filter, including both slot and lifetime stamp',()=>{
 const fixture=JSON.parse(readFileSync(new URL('./fixtures/native-unit-ui-event.json',import.meta.url)));
 assert.equal(fixture.routine,'0076c310');assert.equal(fixture.cases.length,64);
 for(const row of fixture.cases){
  const event={type:132,flags:row.flags,value:0x39f1ddd6,parameter:0xffffffff};
  assert.equal(unitUIEventVisible(event,row),row.posted,JSON.stringify(row));
 }
});

test('selected-unit worker event is conditional notification, with mandatory explicit state and unchanged departure gates',()=>{
 const source=JSON.parse(readFileSync(new URL('../assets/rules/commuters.json',import.meta.url))).rules['751b1a2c'];
 const event=source.successEvents[0],received=[],context={emitEvent:e=>received.push(e),uiEventState:{suppressed:false,unitRef:{slot:7,stamp:19},selectedUnitRef:null}};
 validateUnitEvents(source);assert.deepEqual(prepareUnitEvents(source,true,10,context),[]);
 context.uiEventState.selectedUnitRef={slot:7,stamp:19};const events=prepareUnitEvents(source,true,10,context);assert.equal(events.length,1);emitUnitEvents(events,source,true,10,context);assert.deepEqual(received,[event]);
 assert.throws(()=>prepareUnitEvents(source,true,1,{emitEvent:()=>{}}),/unit-reference state/);
 assert.throws(()=>runUnitRule(source,context),/Unsupported/,'event recovery alone does not satisfy transport, resources or agent tests');
});
