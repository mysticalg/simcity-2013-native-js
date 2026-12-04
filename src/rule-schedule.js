// Schedule specialization is separate from dispatch. A resolved rate does not
// turn sink/event/chain rules into periodic registrations.
export function specializeRuleSchedule(rule, floatProperties) {
  if (!Array.isArray(rule.propertyOperations))
    throw Error('Missing decoded native property operations');
  const result = structuredClone(rule);
  for (const op of rule.propertyOperations) {
    if (op.opId !== 0 || op.data32 || op.data16 || op.data8)
      throw Error('Unsupported native schedule property operation');
    const property = op.property.toString(16).padStart(8,'0');
    const value = floatProperties[property];
    if (!Number.isFinite(value) || !Number.isFinite(op.multiplier) || !Number.isFinite(op.addend))
      throw Error('Missing native Float schedule property');
    const rate = Math.fround(Math.fround(Math.fround(value) * Math.fround(op.multiplier)) + Math.fround(op.addend));
    if (!result.schedule || !Number.isInteger(rate) || rate <= 0 || rate > 0x7fffffff)
      throw Error('Unsupported native rate or missing schedule');
    result.schedule.rate = rate;
  }
  return result;
}
