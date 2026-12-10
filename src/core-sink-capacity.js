const signed = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const word = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const short = value => Number.isInteger(value) && value >= -32768 && value <= 32767;

function binAt(unit, index) {
  const bin = unit?.binEntries?.[index];
  if (!bin || !short(bin.resourceIndex) || !signed(bin.amount) || !signed(bin.capacity)) {
    throw Error('Original indexed Unit resource bin required');
  }
  return bin;
}

function inputs(state, unitIndex, sinkIndex, binding, providers) {
  if (!signed(unitIndex) || unitIndex < 0 || !signed(sinkIndex) || sinkIndex < 0 ||
      typeof providers?.sinkDefinition !== 'function') throw Error('Original core sink indices and definition owner required');
  const unit = state?.units?.[unitIndex], sink = providers.sinkDefinition(sinkIndex);
  if (!unit || !Number.isInteger(unit.activeByte) || unit.activeByte < 0 || unit.activeByte > 255 ||
      !Array.isArray(unit.binEntries) || !Array.isArray(unit.connectedIndices) ||
      !short(binding?.resourceBinIndex) || !sink || !signed(sink.raw2c) || !signed(sink.raw54) ||
      ![sink.flag50, sink.flag51].every(value => Number.isInteger(value) && value >= 0 && value <= 255)) {
    throw Error('Original core Unit, sink and bound resource storage required');
  }
  return {unit, sink};
}

function sumConnected(state, unitIndex, resourceIndex, amount, capacity, providers) {
  if (typeof providers?.connectedUnitIndices !== 'function') throw Error('Original connected Unit enumeration required');
  const indices = providers.connectedUnitIndices(unitIndex);
  if (!Array.isArray(indices) || indices.length > 100000 || indices.some(value => !signed(value) || value < 0)) {
    throw Error('Original connected Unit enumeration result required');
  }
  const add = (left, right) => {
    const result = (left + right) | 0;
    return result < 0 ? 0x7fffffff : result;
  };
  for (const index of indices) {
    const unit = state.units[index];
    if (!Array.isArray(unit?.binEntries)) throw Error('Original connected Unit bin owner required');
    const found = unit.binEntries.findIndex(bin => bin.resourceIndex === resourceIndex);
    if (found < 0) continue;
    const bin = binAt(unit, found);
    if (amount !== null) amount = add(amount, bin.amount);
    if (capacity !== null) capacity = add(capacity, bin.capacity);
  }
  return {amount, capacity};
}

function maskMatches(flags, mask, required) {
  return ((flags & mask) >>> 0) === required;
}

// Complete 005CC240 logical arithmetic. Bindings contain the actual local
// bin indices prepared for this Unit. Sink.masks comes from 00623CA0.
export function nativeCoreSinkCapacity(state, unitIndex, sinkIndex, binding, providers) {
  const {unit, sink} = inputs(state, unitIndex, sinkIndex, binding, providers);
  if (unit.activeByte === 0) return 0;
  if (!Array.isArray(unit.controlWords) || unit.controlWords.length !== 2 || !unit.controlWords.every(word) ||
      !Array.isArray(sink.masks) || sink.masks.length !== 8 || !sink.masks.every(word)) {
    throw Error('Original Unit control words and sink masks required');
  }
  if (!maskMatches(unit.controlWords[0], sink.masks[0], sink.masks[2]) ||
      !maskMatches(unit.controlWords[1], sink.masks[1], sink.masks[3])) return 0;
  if (!Array.isArray(state.globalControlWords) || state.globalControlWords.length !== 2 || !state.globalControlWords.every(word)) {
    throw Error('Original global control words required');
  }
  if (!maskMatches(state.globalControlWords[0], sink.masks[4], sink.masks[6]) ||
      !maskMatches(state.globalControlWords[1], sink.masks[5], sink.masks[7])) return 0;
  if (!Array.isArray(binding.amountTests) || !Array.isArray(binding.binTests)) throw Error('Original bound sink test arrays required');
  for (const test of binding.amountTests) {
    if (!signed(test?.binIndex) || test.binIndex < 0 || !signed(test.amount)) throw Error('Original bound amount test required');
    if (binAt(unit, test.binIndex).amount === test.amount) return 0;
  }
  for (const test of binding.binTests) {
    if (!short(test?.binIndex) || !short(test.resourceIndex) || !Number.isInteger(test.invert) || test.invert < 0 || test.invert > 255) {
      throw Error('Original bound connected bin test required');
    }
    const local = test.binIndex < 0 ? {amount: 0, capacity: 0} : binAt(unit, test.binIndex);
    const total = sumConnected(state, unitIndex, test.resourceIndex, local.amount, local.capacity, providers);
    if (total.amount === (test.invert ? total.capacity : 0)) return 0;
  }
  const local = binding.resourceBinIndex < 0 ? {amount: 0, capacity: 0} : binAt(unit, binding.resourceBinIndex);
  let {amount, capacity} = local;
  if (sink.flag51) {
    if (unit.connectedIndices.length) ({amount, capacity} = sumConnected(state, unitIndex, sink.raw2c, amount, capacity, providers));
  } else if (binding.resourceBinIndex < 0) return 10;
  if (sink.raw54 > 0) {
    if (sink.flag50) amount = Math.max(0, (amount - sink.raw54) | 0);
    else amount = Math.min((amount + sink.raw54) | 0, capacity);
  }
  return sink.flag50 ? amount : (capacity - amount) | 0;
}

// Complete 005CC4B0. The limit is independent of active/control predicates.
// Connected capacity is accumulated after the local minimum-one correction.
export function nativeCoreSinkLimit(state, unitIndex, sinkIndex, binding, providers) {
  const {unit, sink} = inputs(state, unitIndex, sinkIndex, binding, providers);
  let capacity = binding.resourceBinIndex < 0 ? 10 : Math.max(1, binAt(unit, binding.resourceBinIndex).capacity);
  if (sink.flag51 && unit.connectedIndices.length) {
    capacity = sumConnected(state, unitIndex, sink.raw2c, null, capacity, providers).capacity;
  }
  return capacity;
}
