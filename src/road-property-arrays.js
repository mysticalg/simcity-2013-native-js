const word = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

// Complete consumed control/result of 00431fa0. The native +28 getter returns
// the owning container, not a Boolean. After the first successful read, later
// lookups use that owner and must resolve to the same object. Optional misses
// clear their outputs; type/flag/count errors fail the entire read.
// Undefined outputs normalize native output pointers that were never written.
export function nativeReadRoadPropertyArrays(properties, descriptors) {
  if (!Array.isArray(descriptors) || descriptors.length > 100000 ||
      !descriptors.every(row => word(row?.identity) && word(row?.type) &&
        (row.output === undefined || typeof row.output === 'boolean')))
    throw Error('Original parallel-property descriptors required');
  const values = Array(descriptors.length).fill(undefined);
  const result = count => ({count, values});
  if (properties === null) return result(0);
  let owner = properties, bound = false, count = -1;
  for (let i = 0; i < Math.min(descriptors.length, 255); i++) {
    const descriptor = descriptors[i];
    if (descriptor.identity === 0) break;
    if (typeof owner?.getOwned !== 'function') throw Error('Original owner-aware property container required');
    const found = owner.getOwned(descriptor.identity);
    if (found === null || (bound && found.owner !== owner)) {
      if (!(descriptor.type & 0x80000000)) return result(0);
      if (descriptor.output !== false) values[i] = null;
      continue;
    }
    if (typeof found?.owner?.getOwned !== 'function') throw Error('Original property owner required');
    if (!bound) {bound = true; owner = found.owner;}
    const value = found.value;
    if (!Number.isInteger(value?.type) || value.type < 0 || value.type > 0xffff ||
        !Number.isInteger(value.flags) || value.flags < 0 || value.flags > 0xffff)
      throw Error('Original owned typed property required');
    if (value.type !== (descriptor.type & 0x7fffffff) || !(value.flags & 0x10)) return result(0);
    if (!Array.isArray(value.value) || value.value.length > 100000)
      throw Error('Original owned property array required');
    if (count < 0) count = value.value.length;
    else if (count !== value.value.length) return result(0);
    if (descriptor.output !== false) values[i] = value.value;
  }
  return result(count < 0 ? 0 : count);
}
