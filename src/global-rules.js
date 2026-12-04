import {INT32_MAX, runBinRule, substituteBinOperand} from './bin-rules.js';
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;

// Explicit execution only. Global scheduling, probability and chain dispatch are
// external; a successful resource operation is not an environment update loop.
export function specializeGlobalRule(rule,bins){
  if(!bins||typeof bins.get!=='function')throw Error('Missing original global resource state');
  const raw=rule.raw;
  if(!Array.isArray(raw)||raw.length!==26||!raw.every(uint)||raw[0]!==parseInt(rule.id,16)||
      raw[1]||rule.globalPropertySetsPresent!==false||raw[9]||raw[14]||raw[15]||raw[16]||raw[17]||raw[21]||raw[25])
    throw Error('Unsupported original global rule action, property or event');
  if(!Array.isArray(rule.fromBinOperations)||rule.fromBinOperations.length!==rule.fromBinCount||raw[6]!==rule.fromBinCount)
    throw Error('Missing decoded original global dynamic operations');
  const copy=structuredClone(rule);
  for(const row of rule.fromBinOperations){
    // Source 0 is this bin set; source 3 is the game's global set. They coincide
    // only at this global execution boundary. Nearby/map contexts are unsupported.
    if(![0,3].includes(row.sourceScopeIndex)||row.targetScopeIndex!==0||![0,2,3,4].includes(row.writeMode)||
        row.rawSourceFlags!==(row.sourceScopeIndex|(row.readRemainingCapacity?16:0))||
        row.rawTargetFlags!==(row.writeMode<<4)||!Number.isInteger(row.targetOperationIndex)||row.targetOperationIndex<0)
      throw Error('Unsupported original global dynamic mode');
    const bin=bins.get(row.sourceResource),target=copy.operations[row.targetOperationIndex];
    if(!bin||!target)throw Error('Missing original global dynamic source or target');
    const amount=row.readRemainingCapacity?bin.capacity-bin.amount:bin.amount;
    if(!Number.isInteger(amount)||amount<0||amount>INT32_MAX)throw Error('Unsupported original global dynamic amount');
    substituteBinOperand(target,row.writeMode,amount);
  }
  copy.fromBinCount=0;copy.raw[6]=0;
  return copy;
}

export function runGlobalRule(rule,context){
  const resolved=specializeGlobalRule(rule,context.bins);
  if(resolved.testMask.some(Boolean)&&typeof context.flags!=='bigint')throw Error('Missing original global control state');
  const result=runBinRule(resolved,context.bins,context.flags??0n),success=result.ok;
  return {...result,nextRule:success?resolved.onSuccessRule:resolved.onFailRule,
    nextCount:resolved.raw[success?18:22]};
}
