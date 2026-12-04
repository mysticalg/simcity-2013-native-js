import {ResourceBins} from "./bin-rules.js";
import {runUnitRule} from "./unit-rules.js";
const bit=n=>1n<<BigInt(n);
function binding(program,asset){
  const value=program?.assets?.[asset];
  if(program?.format!==1||!value?.units?.length||value.units.length>32||program.units[value.units[0]]?.isModule!==false||value.units.some(id=>!program.units[id]?.showToggle)||value.units.slice(1).some(id=>!program.units[id]?.isModule))throw Error("Missing original utility player-rule binding");
  return value;
}
function context(program,unit){
  return {local:new ResourceBins([[program.declaration.resource,unit.amount,program.declaration.capacity]]),localFlags:unit.open?bit(program.flags.OpenForBusiness):0n};
}
function result(program,asset,ctx){return {asset,amount:ctx.local.get(program.declaration.resource).amount,open:!!(ctx.localFlags&bit(program.flags.OpenForBusiness))};}
export function initializeUnitControls(program,asset){
  const definition=binding(program,asset);
  return {format:1,units:definition.units.map(id=>{
    const ctx=context(program,{amount:program.declaration.amount,open:false});
    const applied=runUnitRule(program.rules[program.initializeRule],ctx);
    if(!applied.ok||!['00000000','ffffffff'].includes(applied.nextRule))throw Error("Unsupported original switch initialization");
    return result(program,id,ctx);
  })};
}
export function validateUnitControls(program,asset,state){
  const definition=binding(program,asset);
  if(state?.format!==1||!Array.isArray(state.units)||state.units.length!==definition.units.length)throw Error("Invalid saved utility switch state");
  for(let i=0;i<state.units.length;i++){
    const unit=state.units[i];
    if(unit.asset!==definition.units[i]||typeof unit.open!=="boolean"||!Number.isInteger(unit.amount)||unit.amount<0||unit.amount>program.declaration.capacity||unit.amount!==Number(unit.open))throw Error("Invalid saved utility switch state");
  }
  return state;
}
export function toggleUnitControls(program,asset,state){
  validateUnitControls(program,asset,state);
  // Work on independent bin/flag contexts. No partial edit reaches the caller
  // if a later attached unit fails its original player-rule chain.
  const trace=[];
  const units=state.units.map(unit=>{
    const ctx=context(program,unit);let id=program.rootRule,steps=0;
    while(id!=='00000000'&&id!=='ffffffff'){
      if(++steps>2||!program.rules[id])throw Error("Unsupported original utility switch continuation");
      const applied=runUnitRule(program.rules[id],ctx);trace.push({asset:unit.asset,rule:id,ok:applied.ok});
      if(applied.nextCount!==0&&applied.nextCount!==1)throw Error("Unsupported original utility switch application count");
      id=applied.nextRule;
      if(id==='00000000'&&!applied.ok)throw Error("Original utility switch rule refused the action");
    }
    return result(program,unit.asset,ctx);
  });
  const next={format:1,units};validateUnitControls(program,asset,next);return {state:next,trace};
}
export const controlsAreOpen=state=>state.units.every(unit=>unit.open);
