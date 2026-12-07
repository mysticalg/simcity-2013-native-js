import {ResourceBins, INT32_MAX} from './bin-rules.js';
const integer = value => Number.isInteger(value) && value >= 0 && value <= INT32_MAX;
const resourceID = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
// 0061cff0: MULSS, ADDSS with 00d210d4, then integer bit adjustment.
// This deliberately preserves Float32 rounding, including halfway values.
export function nativeBinPropertyInteger(value,multiplier=null){
  if(!Number.isFinite(value)||!Number.isFinite(Math.fround(value))||(multiplier!==null&&(!Number.isFinite(multiplier)||!Number.isFinite(Math.fround(multiplier)))))throw Error('Invalid native bin property conversion');
  let scaled=Math.fround(value);if(multiplier!==null)scaled=Math.fround(Math.fround(multiplier)*scaled);
  const view=new DataView(new ArrayBuffer(4));view.setFloat32(0,Math.fround(scaled+12582912),true);
  return (view.getUint32(0,true)+0xb4c00000)|0;
}

// Bounded base-game declaration/override initialization. Initializer events and
// runtime specialization are separate stages; this creates no active simulation.
export function initializeResourceBins(definition) {
  if (!Array.isArray(definition?.layers) || !definition.layers.length || !definition.layers[0].core)
    throw Error('Missing ordered native bin declarations');
  const bins = new Map(), trace = [];
  for (const [index, layer] of definition.layers.entries()) {
    if (layer.core !== (index === 0)) throw Error('Invalid native core/bundle order');
    for (const row of layer.declarations) {
      const amount = row.amount ?? 0;
      if (!resourceID(row.resource) || !integer(row.capacity) || !integer(amount))
        throw Error('Unsupported native bin declaration');
      const old = bins.get(row.resource);
      const next = {capacity: Math.max(row.capacity, old?.capacity ?? 0), amount: Math.max(amount, old?.amount ?? 0)};
      bins.set(row.resource, next);
    }
    if (layer.core) continue;
    for (const field of ['capacity', 'amount']) {
      const mappings = layer.propertyMappings[field];
      if (!Array.isArray(mappings)) throw Error('Missing native property mapping table');
      for (const mapping of mappings) {
        if (!resourceID(mapping.resource)) throw Error('Invalid mapped resource');
        const bin = bins.get(mapping.resource);
        // Native overrides require both an existing bin and an effective Unit Float.
        if (!bin || !mapping.unitValueIsFloat) continue;
        if (!Number.isFinite(mapping.unitValue) || (mapping.multiplier!==null&&!Number.isFinite(mapping.multiplier)))
          throw Error('Unsupported native property multiplier or inversion');
        let operand=Math.fround(mapping.unitValue);
        if(field==='amount'&&mapping.invert)operand=Math.fround(Math.fround(bin.capacity)-operand);
        const value = nativeBinPropertyInteger(operand,mapping.multiplier);
        if (field==='capacity'?!integer(value):!Number.isInteger(value)) throw Error(`Unsupported native bin override ${mapping.resource.toString(16)}=${value}`);
        const next = field === 'amount' ? Math.max(0,Math.min(value, bin.capacity)) : value;
        trace.push({bundle:layer.bundle,resource:mapping.resource,field,property:mapping.property,before:bin[field],after:next});
        bin[field] = next;
      }
    }
  }
  const result = new ResourceBins([], {allowOverCapacity:true});
  for (const [id, bin] of bins) {
    result.set(id, bin.amount, bin.capacity);
  }
  return {bins:result,trace};
}
