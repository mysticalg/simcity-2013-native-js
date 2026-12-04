// Native resource-bin arithmetic recovered from cEcoBinSet rule definitions.
// This is a bounded subset, not the full GlassBox scheduler or unit interpreter.
export const INT32_MAX = 0x7fffffff;
export function substituteBinOperand(operation, mode, value) {
  if (!operation || ![0,2,3,4].includes(mode) || !Number.isInteger(value) || value < 0 || value > INT32_MAX)
    throw Error('Unsupported dynamic resource operand');
  if (mode === 3 && value === INT32_MAX)
    throw Error('Unsupported dynamic range boundary');
  if (mode === 0) operation.input = value;
  else if (mode === 2) operation.output = value;
  else if (mode === 3) operation.output = -value-1; // Inclusive atMost -> exclusive upper bound.
  else { operation.input = value; operation.output = value; } // Non-consuming atLeast check.
}
const unsigned = (n) => n >>> 0;
const flagWord = (words = [0, 0]) =>
  BigInt(unsigned(words[0])) | (BigInt(unsigned(words[1])) << 32n);

export class ResourceBins {
  constructor(entries = [], { allowOverCapacity = false } = {}) {
    this.allowOverCapacity = allowOverCapacity;
    this.bins = new Map();
    for (const [resource, amount, capacity = INT32_MAX] of entries)
      this.set(resource, amount, capacity);
  }
  set(resource, amount, capacity = INT32_MAX) {
    if (
      !Number.isInteger(amount) ||
      !Number.isInteger(capacity) ||
      capacity < 0 ||
      capacity > INT32_MAX ||
      amount < 0 ||
      amount > INT32_MAX ||
      (!this.allowOverCapacity && amount > capacity)
    )
      throw Error("Invalid resource-bin amount or capacity");
    this.bins.set(unsigned(resource), { amount, capacity });
    return this;
  }
  get(resource) {
    return this.bins.get(unsigned(resource));
  }
}

function validateRule(rule) {
  if (
    rule.fromBinCount ||
    (rule.applyResource && rule.applyResource !== 0xffffffff) ||
    (rule.setMask || []).some(Boolean)
  )
    throw Error(
      "This rule needs unimplemented dynamic quantities, property limits or flag writes",
    );
  for (const op of rule.operations) {
    if (
      ![op.resource, op.input, op.output].every(Number.isInteger) ||
      op.input < -INT32_MAX ||
      op.input > INT32_MAX ||
      op.output < -INT32_MAX ||
      op.output > INT32_MAX ||
      (op.input < 0 && op.output !== 0)
    )
      throw Error("Unsupported resource operation");
  }
}

export function countBinRule(rule, bins, flags = 0n) {
  validateRule(rule);
  if ((flags & flagWord(rule.testMask)) !== flagWord(rule.testValue))
    return { count: 0, reason: "flags" };
  let count = INT32_MAX;
  for (const op of rule.operations) {
    const bin = bins.get(op.resource);
    if (!bin) return { count: 0, reason: "missing-bin", resource: op.resource };
    if (op.output < 0) {
      // Negative output encodes an exclusive upper bound, not a negative production.
      if (bin.amount < op.input || bin.amount >= -op.output)
        return { count: 0, reason: "range", resource: op.resource };
      continue;
    }
    if (op.input < 0) {
      // Original ArgScript `free N`: require unused capacity, without producing N.
      count = Math.min(count,Math.max(0,Math.floor((bin.capacity-bin.amount)/-op.input)));
      continue;
    }
    if (op.input > 0)
      count = Math.min(count, Math.floor(bin.amount / op.input));
    if (op.output > op.input)
      count = Math.min(
        count,
        Math.max(0, Math.floor((bin.capacity - bin.amount) / (op.output - op.input))),
      );
  }
  if (count > 0 && count < rule.minApply)
    return { count: 0, reason: "minimum" };
  // Retail maxApply=0 is not a disable switch. Positive configured limits cap the result.
  if (rule.maxApply > 0 && rule.maxApply <= INT32_MAX)
    count = Math.min(count, rule.maxApply);
  return { count, reason: count ? "ready" : "resources" };
}

export function runBinRule(rule, bins, flags = 0n) {
  const eligibility = countBinRule(rule, bins, flags);
  const count = eligibility.count;
  if (!count) return { ...eligibility, id: rule.id, applied: 0, ok: false };
  const changes = [];
  for (const op of rule.operations) {
    if (op.output < 0) continue;
    const bin = bins.get(op.resource),
      before = bin.amount;
    bin.amount = (before + Math.imul(count, op.output - Math.max(0,op.input))) | 0;
    changes.push({ resource: op.resource, before, after: bin.amount });
    // The recovered native update checks bounds after writing; it does not roll back earlier writes.
    if (bin.amount < 0 || bin.amount > bin.capacity)
      return {
        id: rule.id,
        applied: count,
        ok: false,
        reason: "write-bounds",
        changes,
      };
  }
  return { id: rule.id, applied: count, ok: true, changes };
}

export function budgetBinDeclaration(program, name) {
  const declaration = program.binDeclarations?.[name];
  if (!declaration || declaration.resource !== program.resources?.[name] ||
      !Number.isInteger(declaration.resource) || declaration.resource < 0 || declaration.resource > 0xffffffff ||
      !Number.isInteger(declaration.capacity) || !Number.isInteger(declaration.amount) ||
      declaration.amount < 0 || declaration.amount > declaration.capacity || declaration.capacity > INT32_MAX)
    throw Error('Missing or invalid original budget bin declaration');
  return declaration;
}

export function initialBudgetCash(program) {
  return budgetBinDeclaration(program,'money').amount;
}

export function settleAdjustedBudget(
  program,
  cash,
  adjustedIncome,
  adjustedExpenses,
) {
  const integer = (value) =>
    Math.min(INT32_MAX, Math.max(0, Math.trunc(value)));
  const id = program.resources;
  const bins = new ResourceBins([
    [id.money, integer(cash), budgetBinDeclaration(program,'money').capacity],
    [id.adjustedIncome, integer(adjustedIncome), budgetBinDeclaration(program,'adjustedIncome').capacity],
    [id.adjustedExpenses, integer(adjustedExpenses), budgetBinDeclaration(program,'adjustedExpenses').capacity],
  ]);
  // The installed debit record links to the credit record. The current city loop invokes
  // this pair hourly; the original root scheduler and income/expense producers remain incomplete.
  const debit = runBinRule(program.debit, bins);
  const credit = runBinRule(program.credit, bins);
  return { cash: bins.get(id.money).amount, debit, credit };
}
