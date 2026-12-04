import {ResourceBins, INT32_MAX, budgetBinDeclaration, settleAdjustedBudget} from './bin-rules.js';
import {runUnitRule} from './unit-rules.js';

// The city still supplies provisional income/expense totals and hourly timing.
// The original chain below resets adjusted bins, copies raw totals and cancels
// the matching amounts. Only the resulting net side reaches the treasury pair.
export function adjustBudgetTotals(program, income, expenses) {
  if (program.adjustmentRoot !== '3b785cde' || !program.adjustmentRules)
    throw Error('Missing original budget adjustment program');
  const integer = value => {
    if (!Number.isFinite(value)) throw Error('Invalid city budget total');
    // Adapter for the existing fractional city totals, not native tax rounding.
    return Math.min(INT32_MAX, Math.max(0, Math.trunc(value)));
  };
  const entries = ['income','expenses','adjustedIncome','adjustedExpenses'].map(name => {
    const declaration = budgetBinDeclaration(program,name);
    return [declaration.resource, name === 'income' ? integer(income) : name === 'expenses' ? integer(expenses) : declaration.amount,
            declaration.capacity];
  });
  const global = new ResourceBins(entries), trace = [];
  let next = program.adjustmentRoot;
  while (next !== '00000000') {
    if (trace.length >= 3) throw Error('Unsupported original adjustment continuation');
    const rule = program.adjustmentRules[next];
    if (!rule || rule.id !== next) throw Error('Missing original adjustment rule');
    const result = runUnitRule(rule,{global});
    trace.push({id:next,...result});
    next = result.nextRule;
  }
  if (trace.length !== 3) throw Error('Incomplete original adjustment chain');
  return {income:global.get(program.resources.adjustedIncome).amount,
          expenses:global.get(program.resources.adjustedExpenses).amount, trace};
}

export function settleCityBudget(program, cash, income, expenses) {
  const adjustment = adjustBudgetTotals(program,income,expenses);
  return {...settleAdjustedBudget(program,cash,adjustment.income,adjustment.expenses), adjustment};
}
