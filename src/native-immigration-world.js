import {runUnitRule, NativeRuleChainError} from './unit-rules.js';
import {countImmigrationDeparture, runImmigrationDeparture} from './immigration-departures.js';
import {createTransactionInventory} from './transactions.js';
import {nativeInitializeTransactionReference} from './transaction-source-reference.js';
import {nativeQueueCoreTransactionCompletion} from './deferred-transaction-dispatch.js';
import {nativeSendRuleTransaction} from './residential-construction-actions.js';
import {NativeGenerationPool} from './zoning-pools.js';
import {nativeUnitRuleControlEligible} from './unit-rule-control-gate.js';
import {prepareUnitEvents,emitUnitEvents} from './unit-events.js';

const word = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const index = value => Number.isInteger(value) && value >= 0 && value <= 0x7fffffff;
const identity = value => typeof value === 'string' && /^[0-9a-f]{8}$/.test(value);

// The regional scheduler invokes a real Unit root. This owner joins its
// existing inventories to the shared core transaction constructor/send queue.
export class NativeImmigrationWorld {
  constructor({city, hidden = city?.nativeHidden, definitions, core, pool, owners}) {
    if (!city?.nativeGlobals?.bins || !hidden || hidden.pool !== city.nativeUnits?.pool ||
        hidden.definitions !== definitions || definitions?.format !== 1 ||
        !(pool?.generations instanceof NativeGenerationPool) ||
        !(pool.transactions instanceof Map) || !Array.isArray(pool.queue) ||
        core?.transactions !== pool.transactions || core.deferred !== pool.queue ||
        core.transactionPool !== pool.generations ||
        !Array.isArray(core.transactionGenerations) ||
        !owners || ['ruleIndex', 'entryIndex', 'canReach'].some(name => typeof owners[name] !== 'function')) {
      throw Error('Shared regional City, hidden Unit, core transaction and registry owners required');
    }
    Object.assign(this, {city, hidden, definitions, core, pool, owners});
  }

  record(unitIndex) {
    const record = this.hidden.records.get(unitIndex);
    const reference = record?.root.runtime.reference;
    if (!index(unitIndex) || !reference || reference.slot !== unitIndex ||
        this.hidden.pool.resolve(reference) !== unitIndex ||
        !this.definitions.assets[record.definition]) {
      throw Error('Current owned regional Unit reference required');
    }
    return record;
  }

  boundTransaction(record) {
    if (record.boundTransaction === -1) return null;
    const transaction = this.pool.transactions.get(record.boundTransaction);
    if (!transaction || this.core.transactionGenerations[transaction.id] !== transaction.stamp) {
      throw Error('Current owned bound immigration transaction required');
    }
    return transaction;
  }

  context(unitIndex) {
    const record = this.record(unitIndex);
    const context = {
      ...this.definitions.assets[record.definition],
      completeFloatProperties: true,
      completeKeyProperties: true,
      completeIntProperties: true,
      local: record.root.local,
      global: this.city.nativeGlobals.bins,
      globalFlags:this.city.nativeGlobals.controlWords,
      boundTransaction: this.boundTransaction(record),
    };
    Object.defineProperty(context, 'localFlags', {
      get: () => record.root.localFlags,
      set: value => {record.root.localFlags = value;},
    });
    return context;
  }

  services(unitIndex, rule = null) {
    const record = this.record(unitIndex);
    const ruleIndex = rule === null ? null : this.owners.ruleIndex(rule.id);
    const entryIndex = rule === null ? null : this.owners.entryIndex(rule.transportId);
    if (rule !== null && (!index(ruleIndex) || !index(entryIndex))) {
      throw Error('Original registered immigration rule and entry indices required');
    }
    return {
      definitions: this.definitions,
      canReach: (rule, context) => this.owners.canReach(rule, context, record),
      boundTransaction: () => this.boundTransaction(record),
      setBoundTransaction: transaction => {record.boundTransaction = transaction?.id ?? -1;},
      requestCompletion: id => nativeQueueCoreTransactionCompletion(this.core, id),
      createTransaction: (resource, currentRule) => {
        if (currentRule !== rule || resource !== rule.transportId) throw Error('Original validated immigration allocation required');
        return this.createTransaction(unitIndex, resource, currentRule, entryIndex);
      },
      sendTransaction: (id, currentRule) => {
        if (currentRule !== rule) throw Error('Original validated immigration send rule required');
        return nativeSendRuleTransaction(this.core, id, ruleIndex, currentRule);
      },
    };
  }

  createTransaction(unitIndex, resource, rule, entryIndex = this.owners.entryIndex(resource)) {
    const record = this.record(unitIndex);
    const position = record.transform.position;
    if (!index(entryIndex) || !word(this.core.word17a0) ||
        !Array.isArray(position) || position.length !== 3 ||
        !position.every(value => Number.isFinite(value) && Number.isFinite(Math.fround(value)))) {
      throw Error('Original registered immigration entry, core tick and source transform required');
    }
    const inventory = createTransactionInventory(this.definitions, resource);
    this.pool.generations.preflight(1);
    const handle = this.pool.generations.allocate();
    const id = parseInt(handle.slice(8), 16);
    const stamp = parseInt(handle.slice(0, 8), 16);
    if (this.pool.transactions.has(id)) throw Error('Immigration transaction slot already has an owner');
    const transaction = nativeInitializeTransactionReference({
      ...inventory, id, stamp, entryIndex, sourceRuleIndex: -1,
      rule: rule.id, createdTick: this.core.word17a0,
      position: position.map(Math.fround), handlerIndex: -1,
    }, record.root.runtime.reference);
    this.pool.transactions.set(id, transaction);
    this.core.transactionGenerations[id] = stamp;
    return transaction;
  }

  countDeparture(unitIndex, root) {
    const rule = this.definitions.rules[root];
    const context=this.context(unitIndex);
    if(!nativeUnitRuleControlEligible(rule,context))return{count:0,reason:'control-flags'};
    return countImmigrationDeparture(rule, context, this.services(unitIndex));
  }

  runRule(unitIndex, root, {maxSteps = 64} = {}) {
    if (!identity(root) || !Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 4096) {
      throw Error('Original regional rule root and bounded continuation count required');
    }
    const record = this.record(unitIndex);
    const reference = {...record.root.runtime.reference};
    const trace = [];
    let next = root;
    while (next !== '00000000') {
      try {
        if (trace.length >= maxSteps) throw Error('Original regional rule continuation bound reached');
        const rule = this.definitions.rules[next];
        if (rule?.id !== next || rule.raw?.[0] !== parseInt(next, 16)) throw Error('Missing original regional continuation');
        for (const [branch, slot] of [['onSuccessRule', 18], ['onFailRule', 22]]) {
          if (!identity(rule[branch]) || rule[branch] !== rule.raw[slot + 1].toString(16).padStart(8, '0') ||
              (rule[branch] !== '00000000' && rule.raw[slot] !== 1)) {
            throw Error('Unsupported original regional continuation count');
          }
        }
        const context = this.context(unitIndex);
        const departure = rule.raw[1] === 0x02800000;
        if (!departure && context.boundTransaction !== null) context.agent = context.boundTransaction.bins;
        let result;
        if(!nativeUnitRuleControlEligible(rule,context)){
          const events=prepareUnitEvents(rule,false,0,context);emitUnitEvents(events,rule,false,0,context);
          result={ok:false,count:0,applied:0,reason:'control-flags',transactions:[],changes:[],events,nextRule:rule.onFailRule,nextCount:rule.raw[22]};
        }else result=departure
          ?runImmigrationDeparture(rule,context,this.services(unitIndex,rule))
          :runUnitRule(rule,context);
        if(this.owners.afterRule!==undefined){if(typeof this.owners.afterRule!=='function')throw Error('Original regional rule-result owner required');this.owners.afterRule(record,rule,result);}
        trace.push({id: next, ...result});
        if (!identity(result.nextRule)) throw Error('Original regional rule yielded no continuation');
        next = result.nextRule;
        if (this.hidden.get(reference) !== record) return {ok: false, reason: 'unit-reference', trace};
      } catch (cause) {
        throw new NativeRuleChainError(next, trace, cause);
      }
    }
    return {ok: true, trace};
  }
}
