import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ResourceBins } from "../src/bin-rules.js";
import { countUnitRule, runUnitRule } from "../src/unit-rules.js";
const program = JSON.parse(
    readFileSync(new URL("../assets/rules/commuters.json", import.meta.url)),
  ),
  rules = program.rules;
const workerContext = () => ({
  localFlags: 0x80000n,
  local: new ResourceBins([
    [0xc34ce87f, 8, 40],
    [0x55290ac1, 0, 1],
    [0x0ab4dfe1, 1, 10],
  ]),
  global: new ResourceBins([[0xb1731656, 1, 100]]),
});
test("original worker departure gate checks persistent flags and every required resource scope", () => {
  const root = rules["07a49947"],
    context = workerContext();
  assert.deepEqual(root.localControl.testMask, [0x9a800, 0]);
  assert.deepEqual(root.localControl.testValue, [0x80000, 0]);
  assert.equal(countUnitRule(root, context).count, 1);
  context.localFlags = 0n;
  assert.equal(countUnitRule(root, context).reason, "local-flags");
  context.localFlags = 0x80000n;
  context.local.get(0x55290ac1).amount = 1;
  assert.equal(countUnitRule(root, context).reason, "range");
  context.local.get(0x55290ac1).amount = 0;
  context.global.get(0xb1731656).amount = 0;
  assert.equal(countUnitRule(root, context).count, 0);
  delete context.global;
  assert.equal(countUnitRule(root, context).reason, "missing-scope");
});
test("original worker gates return native branch identities without consuming a fictitious trip", () => {
  const context = workerContext(),
    result = runUnitRule(rules["07a49947"], context);
  assert.equal(result.ok, true);
  assert.equal(result.applied, 1);
  assert.equal(result.nextRule, "f0a4d812");
  assert.equal(result.nextCount, 1);
  assert.equal(context.local.get(0xc34ce87f).amount, 8);
  assert.equal(context.global.get(0xb1731656).amount, 1);
  context.local.get(0xc34ce87f).amount = 0;
  const failed = runUnitRule(rules["07a49947"], context);
  assert.equal(failed.ok, false);
  assert.equal(failed.nextRule, "616feaa6");
});
test("native control refresh writes persist and chance remains a scheduling decision", () => {
  const context = { localFlags: 0x70n };
  assert.equal(runUnitRule(rules["203f0385"], context).ok, true);
  assert.equal(context.localFlags, 0n);
  assert.equal(rules["6ae5fc34"].schedule.chance, 0.25);
  runUnitRule(rules["6ae5fc34"], context);
  assert.equal(context.localFlags, 0x10n);
  runUnitRule(rules["6be5fda4"], context);
  assert.equal(context.localFlags, 0x30n);
  runUnitRule(rules["6de6008f"], context);
  assert.equal(context.localFlags, 0x70n);
});
test("unsupported agent launch and unknown controls fail before touching bins or flags", () => {
  const context = workerContext();
  assert.throws(
    () => runUnitRule(rules["751b1a2c"], context),
    /Unsupported native unit/,
  );
  assert.equal(context.local.get(0xc34ce87f).amount, 8);
  assert.equal(context.localFlags, 0x80000n);
  const unknown = structuredClone(rules["07a49947"]);
  unknown.controlTailWords[0] = 1;
  assert.throws(() => runUnitRule(unknown, context), /control remainder/);
  delete context.localFlags;
  assert.throws(
    () => countUnitRule(rules["07a49947"], context),
    /Missing native local flag/,
  );
  const old = structuredClone(rules["07a49947"]);
  delete old.localControl;
  assert.throws(
    () => countUnitRule(old, workerContext()),
    /Missing decoded native controls/,
  );
});
