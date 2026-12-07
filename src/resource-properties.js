import {INT32_MAX} from './bin-rules.js';

// Resource property selectors follow local/nearby/map/global table order.
// 7/8 use the engine reference; 9/10 are inferred from the complete installed
// slot-alignment census. Input/output/both operand modes are kept separate.
export function specializeResourceProperties(rule, floatProperties, {complete=false,keyProperties,completeKeys=false}={}) {
  if (!Array.isArray(rule.propertyOperations))
    throw Error('Missing decoded native property operations');
  const result = structuredClone(rule), remaining = [];
  for (const op of rule.propertyOperations) {
    if (op.opId === 0) { remaining.push(op); continue; }
    if(op.opId===11||op.opId===14){
      if(op.data32||op.data8!==0||op.multiplier!==1||op.addend!==0||!Number.isInteger(op.data16)||op.data16<0)throw Error('Unsupported native resource-key selector');
      const scope=op.opId===11?'local':'global';
      const target=result.scopes[scope]?.[op.data16];if(!target)throw Error('Missing native resource-key target');
      if(!keyProperties)throw Error('Missing native key-property state');
      const key=op.property.toString(16).padStart(8,'0');
      if(!Object.hasOwn(keyProperties,key)){if(completeKeys)continue;throw Error('Incomplete native key-property state');}
      const value=keyProperties[key];
      if(!Array.isArray(value)||value.length!==3||!Number.isInteger(value[0])||value[0]<0||value[0]>0xffffffff||value[1]!==0||value[2]!==0)throw Error('Unsupported native resource key');
      target.resource=value[0];continue;
    }
    if (![7,8,9,10].includes(op.opId) || op.data32 || ![0,1,2].includes(op.data8) || !Number.isInteger(op.data16) || op.data16 < 0)
      throw Error('Unsupported native resource property operation');
    const scope = ['local','nearby','map','global'][op.opId-7];
    const target = result.scopes[scope]?.[op.data16];
    if (!target) throw Error('Missing native property target operation');
    const key = op.property.toString(16).padStart(8,'0');
    if (!Object.hasOwn(floatProperties,key)) {
      if (complete) continue; // Native missing/non-Float properties retain the base operand.
      throw Error('Incomplete native Float property state');
    }
    const value = floatProperties[key];
    if (!Number.isFinite(value) || !Number.isFinite(op.multiplier) || !Number.isFinite(op.addend))
      throw Error('Invalid native Float property expression');
    const amount = Math.fround(Math.fround(Math.fround(value)*Math.fround(op.multiplier))+Math.fround(op.addend));
    if (!Number.isInteger(amount) || amount < 0 || amount > INT32_MAX)
      throw Error('Unsupported fractional or out-of-range native resource property');
    if(op.data8!==0)target.output=amount;
    if(op.data8!==1)target.input=amount;
  }
  result.propertyOperations = remaining;
  return result;
}
