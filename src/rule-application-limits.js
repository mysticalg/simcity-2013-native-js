// Installed 00601180, numeric selectors 5/6: Float expression followed by
// native SSE rounding and a write to minimum/maximum applications. Scheduling,
// inventory initialization, transaction creation and dispatch remain separate.
const bits=new DataView(new ArrayBuffer(4));
export function nativeRulePropertyAmount(value,multiplier,addend){
 if(![value,multiplier,addend].every(Number.isFinite))throw Error('Invalid native Float application-limit expression');
 const expression=Math.fround(Math.fround(Math.fround(value)*Math.fround(multiplier))+Math.fround(addend));
 const rounded=Math.fround(expression+12582912);
 if(!Number.isFinite(rounded))throw Error('Unsupported native application-limit overflow');
 bits.setFloat32(0,rounded,true);
 const amount=(bits.getUint32(0,true)-0x4b400000)>>>0;
 if(amount>0x7fffffff)throw Error('Unsupported negative or overflowing native application limit');
 return amount;
}
export function specializeRuleApplicationLimits(rule,floatProperties,{complete=false}={}){
 if(!Array.isArray(rule.propertyOperations))throw Error('Missing decoded native property operations');
 const result=structuredClone(rule),remaining=[];
 for(const op of result.propertyOperations){
  if(![5,6].includes(op.opId)){remaining.push(op);continue;}
  if(op.data32||op.data16||op.data8)throw Error('Unsupported native application-limit property metadata');
  const key=op.property.toString(16).padStart(8,'0');
  if(!Object.hasOwn(floatProperties,key)){
   if(complete)continue;
   throw Error('Incomplete native Float application-limit property state');
  }
  const amount=nativeRulePropertyAmount(floatProperties[key],op.multiplier,op.addend);
  const index=op.opId===5?15:16;
  if(!Array.isArray(result.raw)||result.raw.length!==36)throw Error('Missing native UnitRule application-limit header');
  result.raw[index]=amount;result[op.opId===5?'minApply':'maxApply']=amount;
 }
 result.propertyOperations=remaining;return result;
}
