import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ResourceBins} from '../src/bin-rules.js';
import {runUnitRuleChain,NativeRuleChainError} from '../src/unit-rules.js';
const json=path=>JSON.parse(readFileSync(path));
const source=json('assets/rules/unit-chain-source.json'),budget=json('assets/rules/economy.json');
const snapshot=bins=>structuredClone([...bins.bins]);
const context=points=>{
 const rules=source.rules,point=rules['24f13c03'].scopes.global[0].resource,prisoner=rules['6cb6500e'].scopes.local[0].resource;
 const resources=[...new Set(['24f13c03','fafb955a','6cb6500e'].flatMap(id=>rules[id].scopes.global.map(op=>op.resource)))];
 // Explicit branch fixture, not a new city's resource initializer or captured agent.
 return {local:new ResourceBins([[prisoner,0,1]]),agent:new ResourceBins([[prisoner,1,1]]),
  global:new ResourceBins(resources.map(id=>[id,id===point?points:0,id===point?10000:1]))};
};
const budgetContext=()=>({global:new ResourceBins(['income','expenses','adjustedIncome','adjustedExpenses'].map(name=>{
 const d=budget.binDeclarations[name];return [d.resource,name==='income'?80:name==='expenses'?180:99,d.capacity];
}))});

test('89 readable original rule blocks identify 109 explicit continuations with single branch counts',()=>{
 assert.equal(source.matches.length,89);assert.equal(source.matches.reduce((n,m)=>n+m.branches.length,0),109);
 assert.equal(source.compiledSource.sha256,json('assets/rules/agent-scope-source.json').compiledSource.sha256);
 const kinds=new Set();
 for(const match of source.matches){
  assert.match(match.source.sha256,/^[a-f0-9]{64}$/);
  for(const branch of match.branches){
   kinds.add(branch.kind);assert.ok(branch.sourceLine>0);
   assert.ok(branch.counts.every(count=>count===1));
   if(branch.kind==='chain')assert.deepEqual(branch.fields,['onSuccessRule','onFailRule']);
   if(source.rules[match.rule])for(const field of branch.fields)assert.equal(source.rules[match.rule][field],branch.target);
  }
 }
 assert.deepEqual([...kinds].sort(),['chain','onFail','onSuccess']);
 for(const id of ['24f13c03','fafb955a'])assert.ok(source.matches.find(m=>m.rule===id)?.branches.some(b=>b.kind==='chain'));
 const branch=source.matches.find(m=>m.rule==='0a183f84');assert.deepEqual(branch.branches.map(b=>b.kind),['onSuccess','onFail']);
});

test('the original chained unlock checks and arrived-agent handoff execute in their retained order',()=>{
 const original=structuredClone(source),ctx=context(3000);
 const {trace}=runUnitRuleChain(source.rules,'24f13c03',ctx);
 assert.deepEqual(trace.map(r=>[r.id,r.ok]),[['24f13c03',true],['fafb955a',true],['6cb6500e',true]]);
 assert.equal(ctx.global.get(source.rules['24f13c03'].scopes.global[2].resource).amount,1);
 assert.equal(ctx.global.get(source.rules.fafb955a.scopes.global[2].resource).amount,1);
 const prisoner=source.rules['6cb6500e'].scopes.local[0].resource;
 assert.equal(ctx.local.get(prisoner).amount,1);assert.equal(ctx.agent.get(prisoner).amount,0);assert.equal(ctx.global.get(prisoner).amount,1);
 assert.deepEqual(source,original);
});

test('chain command follows the original failure continuation too, without granting failed unlock outputs',()=>{
 const ctx=context(0),{trace}=runUnitRuleChain(source.rules,'24f13c03',ctx);
 assert.deepEqual(trace.map(r=>r.ok),[false,false,true]);
 for(const id of ['24f13c03','fafb955a'])assert.equal(ctx.global.get(source.rules[id].scopes.global[2].resource).amount,0);
 assert.equal(ctx.agent.get(source.rules['6cb6500e'].scopes.local[0].resource).amount,0);
});

test('distinct original success and failure links select the exact next identity and retain a partial trace',()=>{
 const rule=source.rules['0a183f84'],agentResource=rule.scopes.nearby[0].resource,globalResource=rule.scopes.global[0].resource;
 for(const amount of [0,2]){
  const ctx={agent:new ResourceBins([[agentResource,amount,2]]),global:new ResourceBins([[globalResource,0,1000]])};
  assert.throws(()=>runUnitRuleChain(source.rules,rule.id,ctx),error=>{
   assert.ok(error instanceof NativeRuleChainError);assert.equal(error.rule,amount?rule.onSuccessRule:rule.onFailRule);
   assert.match(error.cause.message,/Missing original continuation/);assert.equal(error.trace.length,1);
   assert.equal(error.trace[0].applied,amount);return true;
  });
  assert.equal(ctx.agent.get(agentResource).amount,0);assert.equal(ctx.global.get(globalResource).amount,amount*50);
 }
});

test('missing and unsupported later rules stop with earlier native writes intact and no skipped continuation',()=>{
 for(const unsupported of [false,true]){
  const rules=structuredClone(budget.adjustmentRules),ctx=budgetContext();
  if(unsupported)rules['7094d9a7'].raw[1]=1;else delete rules['7094d9a7'];
  assert.throws(()=>runUnitRuleChain(rules,budget.adjustmentRoot,ctx),error=>{
   assert.equal(error.rule,'7094d9a7');assert.equal(error.trace.length,1);assert.equal(error.trace[0].id,'3b785cde');
   assert.match(error.cause.message,unsupported?/Unsupported native/:/Missing original/);return true;
  });
  assert.equal(ctx.global.get(budget.resources.adjustedIncome).amount,0);assert.equal(ctx.global.get(budget.resources.adjustedExpenses).amount,0);
  assert.equal(ctx.global.get(budget.resources.income).amount,80);
 }
});

test('branch-count and identity mismatches fail before that rule writes; bounded cycles cannot block the browser',()=>{
 for(const edit of [r=>r.raw[18]=0,r=>r.raw[18]=2,r=>r.raw[19]=1,r=>r.id='ffffffff',r=>r.raw[0]=0]){
  const rules=structuredClone(budget.adjustmentRules),ctx=budgetContext(),before=snapshot(ctx.global);edit(rules['3b785cde']);
  assert.throws(()=>runUnitRuleChain(rules,budget.adjustmentRoot,ctx),NativeRuleChainError);assert.deepEqual(snapshot(ctx.global),before);
 }
 const rules=structuredClone(budget.adjustmentRules),root=rules['3b785cde'],ctx=budgetContext();
 root.onSuccessRule=root.onFailRule=root.id;root.raw[19]=root.raw[23]=parseInt(root.id,16);
 assert.throws(()=>runUnitRuleChain(rules,root.id,ctx,{maxSteps:3}),error=>{
  assert.equal(error.rule,root.id);assert.equal(error.trace.length,3);assert.match(error.cause.message,/execution bound/);return true;
 });
 assert.deepEqual(runUnitRuleChain({},'00000000',{}),{trace:[]});
 for(const maxSteps of [0,-1,NaN,1.5,4097])assert.throws(()=>runUnitRuleChain(rules,root.id,ctx,{maxSteps}),/execution bound/);
});
