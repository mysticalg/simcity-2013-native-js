import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{ResourceBins}from'../src/bin-rules.js';import{specializeResourceProperties}from'../src/resource-properties.js';import{runUnitRule}from'../src/unit-rules.js';import{stageConstruction}from'../src/budget.js';import{City}from'../src/simulation.js';import{createRegionServer}from'../server/app.js';
const json=p=>JSON.parse(readFileSync('assets/'+p)),catalog=json('catalog.json'),program=json('rules/economy.json'),source=json('rules/construction-source.json'),init=json('rules/resource-init.json');
test('original creation-bound debit and preflight retain raw property bytes and typed costs for expanded utility assemblies',()=>{
 assert.equal(Object.keys(source.bindings).length,44);assert.equal(Object.values(source.bindings).filter(b=>b.createProvider).length,18);assert.equal(source.source.sha256,program.source.sha256);
 for(const[name,mode]of[['gate',2],['debit',0]]){
  const rule=program.construction[name];assert.deepEqual(rule,source.rules[name]);const op=rule.propertyOperations[0],bytes=Buffer.alloc(20);bytes.writeUInt32BE(op.property,0);bytes.writeFloatBE(op.multiplier,4);bytes.writeFloatBE(op.addend,8);bytes.writeUInt32BE(op.data32,12);bytes.writeUInt16BE(op.data16,16);bytes[18]=op.data8;bytes[19]=op.opId;assert.equal(op.data8,mode);assert.equal(createHash('sha256').update(bytes).digest('hex'),source.instructionHashes[name]);
 }
 for(const[id,binding]of Object.entries(source.bindings)){
  if(binding.cost===null)assert.equal(Object.hasOwn(init.assets[id].floatProperties,'0a8a41da'),false);else assert.equal(init.assets[id].floatProperties['0a8a41da'],binding.cost);const layers=init.assets[id].layers;assert.ok(layers.find(l=>l.bundle===binding.canCreateProvider).ruleRegistrations['08327d48'].some(r=>r[0]===0x6cfdf716));if(binding.createProvider)assert.ok(layers.find(l=>l.bundle===binding.createProvider).ruleRegistrations['08327d49'].some(r=>r[0]===0xd79e57a5));
 }
});
test('input property specialization consumes its original cost while retaining the source and unrelated operands',()=>{
 const rule=program.construction.debit,original=structuredClone(rule),global=new ResourceBins([[0x37964372,5000,2147483647]]),context={global,floatProperties:{'0a8a41da':5000},completeFloatProperties:true};
 const specialized=specializeResourceProperties(rule,context.floatProperties);assert.deepEqual(specialized.scopes.global,[{resource:0x37964372,input:5000,output:0}]);assert.equal(runUnitRule(rule,context).ok,true);assert.equal(global.get(0x37964372).amount,0);assert.equal(runUnitRule(rule,context).ok,false);assert.deepEqual(rule,original);
 const input=structuredClone(rule);input.scopes.global[0].output=7;assert.equal(specializeResourceProperties(input,context.floatProperties).scopes.global[0].output,7);
});
test('the dump starter collection lot retains the original zero operand when its Float cost is absent',()=>{
 const asset=catalog.find(a=>a.unitId==='d7b3d048');assert.ok(asset);assert.equal(source.bindings[asset.id].cost,null);assert.equal(Object.hasOwn(init.assets[asset.id].floatProperties,'0a8a41da'),false);
 const global=new ResourceBins([[0x37964372,9000,2147483647]]),result=runUnitRule(program.construction.debit,{global,floatProperties:asset.props,completeFloatProperties:true});assert.equal(result.ok,true);assert.equal(global.get(0x37964372).amount,9000);
 const dump=catalog.find(a=>a.unitId==='5244a0a5'),city=new City(catalog,program),staged=stageConstruction(program,9000,city.constructionUnits(dump));assert.equal(staged.ok,true);assert.equal(staged.cash,0);
});
test('wind assembly uses a native turbine debit and explicit base adapter without double charging; failures are staged',()=>{
 const base=catalog.find(a=>a.category==='power'),turbine=catalog.find(a=>a.category==='turbine'),units=[base,turbine],before=structuredClone(program),result=stageConstruction(program,8000,units);assert.equal(result.ok,true);assert.equal(result.cash,0);assert.equal(result.adapterDebit,3000);assert.equal(result.trace.filter(t=>t.rule==='d79e57a5').length,1);assert.equal(result.trace.at(-1).result.changes[0].before,5000);assert.equal(stageConstruction(program,7999,units).ok,false);assert.deepEqual(program,before);
 const city=new City(catalog,structuredClone(program),{roads:[{id:0,gateway:true,a:{x:-500,y:0},b:{x:500,y:0}}]});assert.ok(city.plop({x:0,y:48},'water').ok);const state=city.serialize();city.economyRules.construction.gate.raw[34]=1;assert.throws(()=>city.plop({x:0,y:48},'water',0,undefined,true),/Unsupported/);assert.equal(city.serialize(),state,'An unsupported native action cannot demolish or charge');
});
test('missing key state on the intact maintenance program still fails without resource writes',()=>{
 const rule=json('rules/maintenance-source.json').rules.aab0d089,global=new ResourceBins([[0xed995a56,100,2147483647]]),local=new ResourceBins([[0xfbf3e9d3,100,100]]),context={global,local,localFlags:0n,floatProperties:{'09ae19d7':100},completeFloatProperties:true};assert.throws(()=>runUnitRule(rule,context),/Missing native key-property state/);assert.equal(global.get(0xed995a56).amount,100);assert.equal(local.get(0xfbf3e9d3).amount,100);
});

test('a real region command batch charges the turbine once and retries without a second debit',async()=>{
 const app=await createRegionServer();await new Promise(r=>app.server.listen(0,'127.0.0.1',r));try{
  const session=app.store.createSession(),base='http://127.0.0.1:'+app.server.address().port,path='regions/cape-trinity/cities/1027';
  const send=async(action,body)=>await(await fetch(base+'/api/'+path+'/'+action,{method:'POST',headers:{Origin:base,Cookie:'simcity_session='+session.secret,'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
  assert.ok((await send('claim',{})).ok);
  const batch={type:'batch',development:1,revision:0,id:'native_turbine_construction',actions:[{type:'road',a:{x:-884,y:166.6},b:{x:-350,y:166.6}},{type:'plop',category:'power',point:{x:-760,y:248},rotation:0,alignRoad:true}]};
  const result=await send('commands',batch);assert.ok(result.ok,JSON.stringify(result));const state=JSON.parse(app.store.city('cape-trinity',1027).state),road=state.roads.find(r=>!r.gateway),cost=Math.ceil(Math.hypot(road.b.x-road.a.x,road.b.y-road.a.y)*4);assert.equal(state.cash,50000-cost-8000);assert.equal(state.lots.length,1);
  assert.equal((await send('commands',batch)).revision,result.revision);assert.equal(app.store.city('cape-trinity',1027).state,JSON.stringify(state));
 }finally{await app.close()}
});
