import {ResourceBins, INT32_MAX, budgetBinDeclaration, settleAdjustedBudget} from './bin-rules.js';
import {runUnitRule,runUnitRuleChain} from './unit-rules.js';

// Presentation groups for the current city economy. These name the existing
// zone/service totals; they do not replace native budget resource categories.
export function cityBudgetGroup(lot,asset){
  if(['r','c','i'].includes(lot.category))return lot.category;
  if(lot.category==='power')return 'Power';
  if(lot.category==='water')return 'Water';
  return ['Sewage','Government','Waste Disposal','Fire','Health','Police','Education','Mass Transit','Parks'].includes(asset.buildGroup)?asset.buildGroup:'City Specialization';
}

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
  const global = new ResourceBins(entries);
  const {trace} = runUnitRuleChain(program.adjustmentRules,program.adjustmentRoot,{global},{maxSteps:3});
  if (trace.length !== 3) throw Error('Incomplete original adjustment chain');
  return {income:global.get(program.resources.adjustedIncome).amount,
          expenses:global.get(program.resources.adjustedExpenses).amount, trace};
}

export function settleCityBudget(program, cash, income, expenses) {
  const adjustment = adjustBudgetTotals(program,income,expenses);
  return {...settleAdjustedBudget(program,cash,adjustment.income,adjustment.expenses), adjustment};
}

// Staged construction boundary. Aggregate assembly validation and the base-tool
// charge remain adapters; only an original creation-bound debit is dispatched.
export function stageConstruction(program,cash,units){
  if(!units.length)return {ok:true,cash,trace:[],adapterDebit:0};
  const construction=program.construction;
  if(!construction?.gate||!construction?.debit||!construction.bindings)throw Error('Missing original construction program');
  if(!Number.isInteger(cash)||cash<0)return {ok:false,message:'Construction needs a nonnegative whole treasury amount.'};
  const declaration=budgetBinDeclaration(program,'money');
  const global=new ResourceBins([[declaration.resource,cash,declaration.capacity]]),trace=[];
  const prepared=units.map(unit=>{
    const binding=construction.bindings[unit.id];if(!binding)throw Error('Missing original construction binding '+unit.id);
    const floatProperties=Object.hasOwn(unit.props,'0a8a41da')?{'0a8a41da':unit.props['0a8a41da']}:{};
    const cost=floatProperties['0a8a41da']??0;
    if(!Number.isInteger(cost)||cost<0)throw Error('Unsupported original construction quantity');
    return {unit,binding,cost,context:{global,floatProperties,completeFloatProperties:true}};
  });
  const total=prepared.reduce((sum,row)=>sum+row.cost,0);
  if(total>cash)return {ok:false,message:'Not enough simoleons.'};
  for(const row of prepared){
    const result=runUnitRule(construction.gate,row.context);trace.push({unit:row.unit.id,rule:construction.gate.id,result});
    if(!result.ok)return {ok:false,message:'The original construction affordability check failed.'};
  }
  const adapterDebit=prepared.filter(row=>!row.binding.debitOnCreate).reduce((sum,row)=>sum+row.cost,0);
  global.get(declaration.resource).amount-=adapterDebit;
  for(const row of prepared.filter(row=>row.binding.debitOnCreate)){
    const result=runUnitRule(construction.debit,row.context);trace.push({unit:row.unit.id,rule:construction.debit.id,result});
    if(!result.ok)return {ok:false,message:'The original construction debit could not be applied.'};
  }
  const next=global.get(declaration.resource).amount;
  if(next!==cash-total)throw Error('Original construction accounting disagrees with the assembly price');
  return {ok:true,cash:next,trace,adapterDebit};
}
