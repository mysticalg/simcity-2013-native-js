import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  ResourceBins,
  countBinRule,
  runBinRule,
  settleAdjustedBudget,
  INT32_MAX,
} from "../src/bin-rules.js";
const original = JSON.parse(
  await readFile(
    new URL("../assets/rules/economy.json", import.meta.url),
    "utf8",
  ),
);
const rule = (operations, extra = {}) => ({
  id: "test",
  operations,
  minApply: 1,
  maxApply: 0,
  fromBinCount: 0,
  applyResource: 0,
  testMask: [0, 0],
  testValue: [0, 0],
  setMask: [0, 0],
  ...extra,
});

test("installed compiled budget records retain their source identity and chain", () => {
  assert.equal(
    original.source.sha256,
    "a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381",
  );
  assert.equal(original.source.globalRules, 573);
  assert.equal(original.debit.byteOffset, 4303253);
  assert.equal(original.debit.onSuccessRule, original.credit.id);
  assert.equal(original.debit.maxApply, 0);
});
test("original budget pair debits adjusted expenses then credits adjusted income", () => {
  const r = settleAdjustedBudget(original, 50000, 380, 180);
  assert.equal(r.cash, 50200);
  assert.equal(r.debit.applied, 180);
  assert.equal(r.credit.applied, 380);
  assert.deepEqual(
    r.debit.changes.map((c) => [c.before, c.after]),
    [
      [180, 180],
      [50000, 49820],
    ],
  );
});
test("native money input limits expenses to available funds", () => {
  const r = settleAdjustedBudget(original, 50, 80, 180);
  assert.equal(r.cash, 80);
  assert.equal(r.debit.applied, 50);
  assert.equal(r.credit.applied, 80);
});
test("zero expenses do not prevent the credit operation; integer bins reject fractional state", () => {
  assert.equal(settleAdjustedBudget(original, 100, 12.9, 0).cash, 112);
  assert.throws(() => new ResourceBins([[1, 0.5, 10]]));
});
test("negative output checks an exclusive range and does not subtract resources", () => {
  const r = rule([{ resource: 1, input: 3, output: -4 }], { maxApply: 1 });
  const bins = new ResourceBins([[1, 3, 10]]);
  assert.equal(runBinRule(r, bins).applied, 1);
  assert.equal(bins.get(1).amount, 3);
  bins.set(1, 4, 10);
  assert.equal(countBinRule(r, bins).reason, "range");
  bins.set(1, 2, 10);
  assert.equal(countBinRule(r, bins).reason, "range");
});
test("remaining capacity, minApply and positive maxApply bound resource counts", () => {
  const bins = new ResourceBins([[1, 22, 24]]),
    op = [{ resource: 1, input: 0, output: 1 }];
  assert.equal(countBinRule(rule(op), bins).count, 2);
  assert.equal(countBinRule(rule(op, { maxApply: 1 }), bins).count, 1);
  assert.equal(countBinRule(rule(op, { minApply: 3 }), bins).count, 0);
  bins.set(1, 24, 24);
  assert.equal(countBinRule(rule(op), bins).count, 0);
});
test("flag conditions and unavailable dynamic behavior cannot silently execute", () => {
  const bins = new ResourceBins([[1, 0, 10]]),
    r = rule([{ resource: 1, input: 0, output: 1 }], {
      testMask: [4, 0],
      testValue: [0, 0],
      maxApply: 1,
    });
  assert.equal(countBinRule(r, bins, 4n).reason, "flags");
  assert.equal(countBinRule(r, bins, 0n).count, 1);
  assert.throws(
    () => runBinRule({ ...r, fromBinCount: 1 }, bins),
    /unimplemented/,
  );
  assert.equal(
    countBinRule(rule([{ resource: 2, input: 0, output: 1 }]), bins).reason,
    "missing-bin",
  );
});
test("native failed updates preserve already written values rather than inventing rollback", () => {
  const bins = new ResourceBins([[1, 1, 1]]),
    r = rule([
      { resource: 1, input: 1, output: 0 },
      { resource: 1, input: 1, output: 0 },
    ]);
  const result = runBinRule(r, bins);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "write-bounds");
  assert.equal(bins.get(1).amount, -1);
  assert.equal(result.changes.length, 2);
});
test("positive production cannot overflow a full signed resource bin", () => {
  const bins = new ResourceBins([[1, INT32_MAX, INT32_MAX]]);
  assert.equal(
    countBinRule(rule([{ resource: 1, input: 0, output: 1 }]), bins).count,
    0,
  );
});
