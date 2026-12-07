import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeReadUnitSoundAliases,nativeStaticUnitSoundAliases,nativeUnitSoundEventIgnored} from '../src/unit-sound-events.js';
import {initializeResourceBins} from '../src/resource-init.js';
import {runUnitRule} from '../src/unit-rules.js';
const bytes=p=>readFileSync(new URL('../'+p,import.meta.url)),json=p=>JSON.parse(bytes(p));
const source=json('assets/rules/unit-sound-aliases.json'),fixture=json('tests/fixtures/native-unit-sound-events.json');
const typed=values=>({type:32,flags:0x30,value:values.map(n=>[n,0,0])});
function owner(properties,parent=null){
 const node={getOwned(id){return Object.hasOwn(properties,id)?{owner:node,value:properties[id]}:parent?.getOwned(id)??null;}};
 return node;
}

test('sound alias exclusion matches 18 original executions, including optional aliases mapped to zero or nonzero targets',()=>{
 assert.equal(fixture.cases.length,18);
 for(const row of fixture.cases)assert.equal(nativeUnitSoundEventIgnored({type:3,value:row.identity},new Map(row.aliases)),row.ignored);
 assert.throws(()=>nativeUnitSoundEventIgnored({type:3,value:0xaadf2ef2}),/alias state/);
});

test('sound aliases retain original property owners and later layer overwrite, including zero targets',()=>{
 const parent=owner({[0x0ce4a3c9]:typed([1,2]),[0x0ce4a3e2]:typed([10,20])});
 const child=owner({[0x0ce4a3e2]:typed([99,99])},parent);
 assert.deepEqual([...nativeReadUnitSoundAliases([child])],[[1,10],[2,20]],'first inherited array binds subsequent reads to that owner');
 const next=owner({[0x0ce4a3c9]:typed([2]),[0x0ce4a3e2]:typed([0])});
 assert.deepEqual([...nativeReadUnitSoundAliases([child,next])],[[1,10],[2,0]]);
 assert.deepEqual([...nativeReadUnitSoundAliases([owner({[0x0ce4a3c9]:typed([3])},parent)])],[],'second array from another owner fails');
});

test('all 126 extracted static visual/bundle sound maps load with source receipts and no flattened owners',()=>{
 assert.equal(source.initializationSha256,createHash('sha256').update(bytes('assets/rules/resource-init.json')).digest('hex'));
 assert.equal(Object.keys(source.assets).length,126);
 for(const key of Object.keys(source.assets))assert.ok(nativeStaticUnitSoundAliases(source,key) instanceof Map);
 for(const [key,row]of Object.entries(source.containers)){
  assert.match(source.sources[key].sha256,/^[0-9a-f]{64}$/);
  if(row.parent!==null)assert.ok(source.containers[row.parent]);
 }
 const wind=nativeStaticUnitSoundAliases(source,'b5923139-a8a8d19e');
 assert.deepEqual([...wind],[[0x8654d58b,0x63b2a84c]]);
 assert.equal(wind.has(0xaadf2ef2),false);
 const malformed=structuredClone(source);malformed.containers[malformed.assets['b5923139-a8a8d19e'].visual].parent=malformed.assets['b5923139-a8a8d19e'].visual;
 assert.throws(()=>nativeStaticUnitSoundAliases(malformed,'b5923139-a8a8d19e'),/Cyclic/);
});

test('actual arrival sound uses its source map; missing or newly mapped playback cannot permit partial resource writes',()=>{
 const rule=json('assets/rules/worker-arrivals.json').rules['c85dc997'];
 const setup=()=>({local:initializeResourceBins(json('assets/rules/resource-init.json').assets['b5923139-a8a8d19e']).bins});
 for(const aliases of[undefined,new Map([[0xaadf2ef2,0x12345678]])]){
  const context={...setup(),unitSoundAliases:aliases},before=structuredClone([...context.local.bins]);
  assert.throws(()=>runUnitRule(rule,context),/Unsupported native unit event/);
  assert.deepEqual([...context.local.bins],before);
 }
 const context={...setup(),unitSoundAliases:nativeStaticUnitSoundAliases(source,'b5923139-a8a8d19e')};
 const result=runUnitRule(rule,context);
 assert.equal(result.ok,true);assert.equal(result.nextRule,'bfb4b8b8');assert.deepEqual(result.events,[]);
 for(const op of rule.scopes.local)assert.equal(context.local.get(op.resource).amount,1);
});
