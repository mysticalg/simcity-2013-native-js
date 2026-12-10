import {nativeUnitPeriodicEligible, nativeUnitPeriodicPriority} from './unit-periodic-eligibility.js';

const word = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const integer = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const index = value => integer(value) && value >= 0;

function validateState(state) {
  if (!Array.isArray(state?.queue) || state.queue.length > 100000 ||
      !index(state.processed) || state.processed > state.queue.length ||
      state.queue.some(row => !integer(row?.priority) || !index(row.unit) || !index(row.instance) || !word(row.stamp))) {
    throw Error('Original stamped periodic candidate queue and consumed prefix required');
  }
}

// Native 005D9F40's signed-priority introsort. Equal keys retain its exact
// partition/heap/insertion order rather than host Array.sort ordering.
function sortCandidates(values) {
  const before = (a, b) => a.priority < b.priority;
  function adjust(base, hole, count, top, value) {
    let child = hole * 2 + 2;
    while (child < count) {
      if (before(values[base + child], values[base + child - 1])) child--;
      values[base + hole] = values[base + child];
      hole = child;
      child = hole * 2 + 2;
    }
    if (child === count) {
      values[base + hole] = values[base + child - 1];
      hole = child - 1;
    }
    while (hole > top) {
      const parent = (hole - 1) >> 1;
      if (!before(values[base + parent], value)) break;
      values[base + hole] = values[base + parent];
      hole = parent;
    }
    values[base + hole] = value;
  }
  function heap(first, last) {
    const count = last - first;
    for (let parent = (count - 2) >> 1; parent >= 0; parent--) adjust(first, parent, count, parent, values[first + parent]);
    for (let size = count; size > 1; size--) {
      const value = values[first + size - 1];
      values[first + size - 1] = values[first];
      adjust(first, 0, size - 1, 0, value);
    }
  }
  function insertion(first, last, guarded) {
    for (let current = guarded ? first + 1 : first; current < last; current++) {
      const value = values[current];
      let hole = current;
      while ((!guarded || hole !== first) && before(value, values[hole - 1])) {
        values[hole] = values[hole - 1];
        hole--;
      }
      values[hole] = value;
    }
  }
  function intro(first, last, depth) {
    while (last - first > 28 && depth > 0) {
      const middle = first + Math.floor((last - first) / 2);
      const a = values[first], b = values[middle], c = values[last - 1];
      let pivot = middle;
      if (!before(a, b)) {
        if (!before(a, c)) {if (before(b, c)) pivot = last - 1;}
        else pivot = first;
      } else if (!before(b, c)) pivot = !before(a, c) ? first : last - 1;
      const selected = values[pivot];
      let left = first, right = last;
      for (;;) {
        while (before(values[left], selected)) left++;
        do {right--;} while (before(selected, values[right]));
        if (left >= right) break;
        [values[left], values[right]] = [values[right], values[left]];
        left++;
      }
      depth--;
      intro(left, last, depth);
      last = left;
    }
    if (depth === 0) heap(first, last);
  }
  if (!values.length) return values;
  let shifts = 0;
  for (let count = values.length; count; count >>= 1) shifts++;
  intro(0, values.length, shifts * 2 - 2);
  if (values.length > 28) {
    insertion(0, 28, true);
    insertion(28, values.length, false);
  } else insertion(0, values.length, true);
  return values;
}

// Selected actual Unit registrations from 005DEA60, followed by the
// unbounded 005E0650 candidate consumer. The caller's prepareUnits performs
// the genuine refresh/observer/property phase before exposing ordered Units.
// Each exposed Unit supplies its actual rule clocks and cached count words.
export class NativeUnitPeriodicWorld {
  constructor({core, state, randomState, owners}) {
    validateState(state);
    if (!word(core?.word17a0) || !word(randomState?.word) || !owners ||
        ['prepareUnits', 'units', 'unitStamp', 'cacheWord', 'runRule', 'boundTransaction', 'completeTransaction', 'emitUnitEvent', 'setBoundTransaction'].some(name => typeof owners[name] !== 'function')) {
      throw Error('Original core, periodic RNG, selected Unit and execution owners required');
    }
    Object.assign(this, {core, state, randomState, owners});
  }

  collect() {
    validateState(this.state);
    this.state.queue.splice(0, this.state.processed);
    this.state.processed = 0;
    const retained = this.state.queue.length;
    this.owners.prepareUnits();
    this.core.chanceWord = Math.imul(this.core.word17a0, 0x278dde6d) >>> 0;
    const units = this.owners.units();
    if (!Array.isArray(units) || units.length > 100000) throw Error('Original selected Unit order required');
    let previousUnit = -1;
    for (const unit of units) {
      const {unitIndex, record, profile, rules} = unit;
      if (!index(unitIndex) || unitIndex <= previousUnit || !record || !Array.isArray(record.clocks) ||
          !Array.isArray(profile?.periodic) || profile.periodic.length !== record.clocks.length ||
          !word(record.root?.runtime?.creationTick)) throw Error('Original ordered Unit registrations and clocks required');
      previousUnit = unitIndex;
      const bytes = record.bytes;
      if (!bytes || ['64', '65', '67'].some(key => !Number.isInteger(bytes[key]) || bytes[key] < 0 || bytes[key] > 255)) throw Error('Original selected Unit state bytes required');
      if (bytes['65'] !== 0 || bytes['64'] === 0) continue;
      for (let instance = 0; instance < record.clocks.length; instance++) {
        const binding = profile.periodic[instance], storage = record.clocks[instance];
        // A bounded source-backed owner can expose selected registrations,
        // retaining their actual original Unit instance numbers in the one
        // shared queue. Hidden owners continue to use their complete prefix.
        const sourceInstance=binding.sourceInstance??instance;
        if(!index(sourceInstance))throw Error('Original periodic source instance required');
        const rule = rules?.[binding.rule], schedule = unit.scheduleFor(instance);
        if (storage.rule !== binding.rule || rule?.id !== binding.rule) throw Error('Original periodic registration identity required');
        if (!nativeUnitPeriodicEligible(storage.clock, schedule, rule, this.core, {
          unitIndex, createdTick: record.root.runtime.creationTick, stateByte67: bytes['67'], randomState: this.randomState,
        })) continue;
        const stamp = this.owners.unitStamp(unitIndex);
        if (!word(stamp)) throw Error('Original periodic candidate generation required');
        this.state.queue.push({priority: nativeUnitPeriodicPriority(schedule.priority, this.owners.cacheWord(unitIndex, sourceInstance)), unit: unitIndex, instance:sourceInstance, stamp});
      }
    }
    const added = sortCandidates(this.state.queue.splice(retained));
    this.state.queue.push(...added);
    validateState(this.state);
    return added.length;
  }

  processAll() {
    validateState(this.state);
    const first = this.state.processed;
    this.state.processed = this.state.queue.length;
    for (let cursor = first; cursor < this.state.processed; cursor++) {
      const candidate = this.state.queue[cursor];
      if (this.owners.unitStamp(candidate.unit) !== candidate.stamp) continue;
      this.owners.runRule(candidate.unit, candidate.instance);
      const transaction = this.owners.boundTransaction(candidate.unit);
      if (!Number.isInteger(transaction) || transaction < -1 || transaction > 0x7fffffff) throw Error('Original post-rule bound transaction index required');
      if (transaction >= 0) {
        this.owners.completeTransaction(transaction);
        this.owners.emitUnitEvent(0x26, candidate.unit, 0);
        this.owners.setBoundTransaction(candidate.unit, -1);
      }
    }
    return this.state.processed - first;
  }
}
