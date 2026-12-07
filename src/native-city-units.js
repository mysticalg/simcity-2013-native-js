import {createNativeUnitTree} from './unit-tree.js';
import {ResourceBins} from './bin-rules.js';
import {NativeUnitPool} from './native-unit-pool.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const lotId=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
function savedFlags(value){if(typeof value!=='bigint'||value<0n||value>0xffffffffffffffffn)throw Error('Original unsigned 64-bit unit flags required');return value.toString(16).padStart(16,'0');}
function restoreFlags(node,row){if('flags'in row){if(typeof row.flags!=='string'||!/^[0-9a-f]{16}$/.test(row.flags))throw Error('Invalid native unit flags snapshot');node.localFlags=BigInt('0x'+row.flags);}}
const validReference=ref=>ref&&lotId(ref.slot)&&word(ref.stamp);
function runtimeState(value){
 if(value?.format!==1||!validReference(value.reference)||!word(value.creationTick)||!word(value.propertySelector)||!['creating','created'].includes(value.phase))throw Error('Invalid native unit runtime snapshot');
 return {format:1,reference:{slot:value.reference.slot,stamp:value.reference.stamp},creationTick:value.creationTick,phase:value.phase,propertySelector:value.propertySelector};
}
function restoreRuntime(node,row){if('runtime'in row)node.runtime=runtimeState(row.runtime);}
function eventState(value){if(!validReference(value?.unit)||!Number.isInteger(value.slot)||value.slot<0||value.slot>=22)throw Error('Invalid stamped native unit event');return{unit:{slot:value.unit.slot,stamp:value.unit.stamp},slot:value.slot};}
function uniqueRuntimeReferences(lots){const slots=new Set();for(const tree of lots.values())for(const node of tree.nodes)if(node.runtime!==undefined){const {slot}=runtimeState(node.runtime).reference;if(slots.has(slot))throw Error('Duplicate active native unit runtime slot');slots.add(slot);}}
function poolReferences(lots,pool){if(pool!==null)for(const tree of lots.values())for(const node of tree.nodes)if(node.runtime!==undefined&&pool.resolve(node.runtime.reference)<0)throw Error('Native Unit runtime reference differs from owned pool');}
const templates=new WeakMap();
function templateFor(secondary,resources,asset){
 let byResource=templates.get(secondary);if(!byResource){byResource=new WeakMap();templates.set(secondary,byResource);}
 let cache=byResource.get(resources);if(!cache){cache=new Map();byResource.set(resources,cache);}
 let template=cache.get(asset);if(!template){template=createNativeUnitTree(secondary,resources,asset);cache.set(asset,template);}
 return template;
}
function instantiate(secondary,resources,asset,saved){
 const template=templateFor(secondary,resources,asset);
 if(saved&&(!Array.isArray(saved)||saved.length!==template.nodes.length))throw Error('Native snapshot unit topology mismatch');
 const nodes=template.nodes.map((node,index)=>{
  const row=saved?.[index];
  if(saved&&(row?.id!==node.id||row.asset!==node.asset||!Array.isArray(row.bins)||row.bins.length>65536))throw Error('Native snapshot inventory owner mismatch');
  const entries=row?row.bins:[...node.local.bins].map(([resource,bin])=>[resource,bin.amount,bin.capacity]),seen=new Set(),local=new ResourceBins([],{allowOverCapacity:true});
  for(const bin of entries){if(!Array.isArray(bin)||bin.length!==3||!word(bin[0])||seen.has(bin[0]))throw Error('Invalid native snapshot resource identity');seen.add(bin[0]);local.set(...bin);}
  const copy={...node,attachment:node.attachment?structuredClone(node.attachment):null,local,connected:[],children:[]};if(row){restoreFlags(copy,row);restoreRuntime(copy,row);}return copy;
 });
 for(const node of template.nodes){nodes[node.id].connected=node.connected.map(other=>nodes[other.id]);nodes[node.id].children=node.children.map(other=>nodes[other.id]);}
 return {root:nodes[template.root.id],nodes};
}

// Browser save adapter for owned native inventories, not the original binary
// save format. Construction alone fires no completion/immigration event.
export class NativeCityUnits{
 constructor(secondary,resources){this.secondary=secondary;this.resources=resources;this.lots=new Map();this.events=[];this.pool=null;}
 initializeFreshPool(){if(this.pool!==null||this.lots.size||this.events.length)throw Error('Explicit fresh empty native Unit owner required');this.pool=new NativeUnitPool();return this.pool;}
 enqueueEvent(reference,slot){if(this.events.length>=100000)throw Error('Native unit event queue bound reached');this.events.push(eventState({unit:reference,slot}));}
 ensure(lot){
  if(!lotId(lot?.id)||typeof lot.asset!=='string')throw Error('Native city lot identity required');
  const existing=this.lots.get(lot.id);
  if(existing){if(existing.asset!==lot.asset)throw Error('Native unit replacement requires explicit lifecycle cleanup');return existing;}
  const tree=instantiate(this.secondary,this.resources,lot.asset),record={asset:lot.asset,...tree};this.lots.set(lot.id,record);return record;
 }
 // Reconcile inventory ownership after a real lot edit. The lifecycle hook
 // runs before releasing replaced/removed trees; transport owners attach
 // their cancellation/retirement there rather than losing live references.
 reconcile(lots,{beforeRetire}={}){
  if(!Array.isArray(lots)||lots.length>5000||(beforeRetire!==undefined&&typeof beforeRetire!=='function'))throw Error('Native city lot ownership list required');
  const pending=new Map(),retired=[];
  for(const lot of lots){
   if(!lotId(lot?.id)||pending.has(lot.id)||typeof lot.asset!=='string')throw Error('Duplicate or invalid native city lot identity');
   const old=this.lots.get(lot.id);
   pending.set(lot.id,old?.asset===lot.asset?old:{asset:lot.asset,...instantiate(this.secondary,this.resources,lot.asset)});
  }
  for(const[id,tree]of this.lots)if(pending.get(id)!==tree)retired.push({lot:id,tree,replacement:pending.get(id)??null});
  if(beforeRetire)for(const row of retired)beforeRetire(row);
  this.lots=pending;return retired;
 }
 snapshot(){
  uniqueRuntimeReferences(this.lots);
  poolReferences(this.lots,this.pool);
  const baselines=new Map(),describe=node=>({id:node.id,asset:node.asset,bins:[...node.local.bins].map(([resource,bin])=>[resource,bin.amount,bin.capacity])});
  const lots=[...this.lots].map(([lot,tree])=>{
   const template=templateFor(this.secondary,this.resources,tree.asset);
   if(!baselines.has(tree.asset))baselines.set(tree.asset,{asset:tree.asset,nodes:template.nodes.map(describe)});
   return {lot,asset:tree.asset,nodes:tree.nodes.map(node=>{
    const original=template.nodes[node.id].local.bins,bins=[];
    for(const[resource,bin]of node.local.bins){const base=original.get(resource);if(!base||base.amount!==bin.amount||base.capacity!==bin.capacity)bins.push([resource,bin.amount,bin.capacity]);}
    const removed=[...original.keys()].filter(resource=>!node.local.bins.has(resource));
    return {id:node.id,asset:node.asset,bins,...(removed.length?{removed}:{}),...(node.localFlags!==undefined?{flags:savedFlags(node.localFlags)}:{}),...(node.runtime!==undefined?{runtime:runtimeState(node.runtime)}:{})};
   })};
  });
  // One self-contained baseline per building type, plus per-instance changes.
  // Keeping the baseline in the save preserves amounts across asset revisions.
  if(!Array.isArray(this.events)||this.events.length>100000)throw Error('Invalid native unit event queue');
  return {format:2,templates:[...baselines.values()],lots,...(this.events.length?{events:this.events.map(eventState)}:{}),...(this.pool!==null?{unitPool:this.pool.snapshot()}:{})};
 }
 restore(snapshot,lots){
  if(![1,2].includes(snapshot?.format)||!Array.isArray(snapshot.lots)||snapshot.lots.length>5000||!Array.isArray(lots)||snapshot.lots.length!==lots.length)throw Error('Unsupported native city unit snapshot');
  if('events'in snapshot&&(!Array.isArray(snapshot.events)||snapshot.events.length>100000))throw Error('Invalid native unit event queue');
  const events=(snapshot.events??[]).map(eventState);
  const pool='unitPool'in snapshot?new NativeUnitPool(snapshot.unitPool):null;
  const source=new Map(lots.map(lot=>[lot.id,lot])),pending=new Map();
  if(source.size!==lots.length||lots.some(lot=>!lotId(lot?.id)||typeof lot.asset!=='string'))throw Error('Native snapshot lot ownership mismatch');
  const baselines=new Map();
  if(snapshot.format===2){
   if(!Array.isArray(snapshot.templates)||snapshot.templates.length>snapshot.lots.length)throw Error('Invalid native inventory baseline table');
   for(const row of snapshot.templates){
    if(typeof row?.asset!=='string'||baselines.has(row.asset)||!Array.isArray(row.nodes))throw Error('Invalid native inventory baseline owner');
    instantiate(this.secondary,this.resources,row.asset,row.nodes);baselines.set(row.asset,row.nodes);
   }
  }
  for(const saved of snapshot.lots){
   if(!lotId(saved?.lot)||pending.has(saved.lot)||source.get(saved.lot)?.asset!==saved.asset)throw Error('Native snapshot lot ownership mismatch');
   if(!Array.isArray(saved.nodes))throw Error('Native snapshot unit topology mismatch');
   if(snapshot.format===2&&!baselines.has(saved.asset))throw Error('Missing saved native inventory baseline');
   const tree=instantiate(this.secondary,this.resources,saved.asset,snapshot.format===1?saved.nodes:baselines.get(saved.asset));
   if(saved.nodes.length!==tree.nodes.length)throw Error('Native snapshot unit topology mismatch');
   if(snapshot.format===2)for(let i=0;i<tree.nodes.length;i++){
    const row=saved.nodes[i],node=tree.nodes[i],seen=new Set();
    if(row?.id!==node.id||row.asset!==node.asset||!Array.isArray(row.bins)||row.bins.length>65536||('removed'in row&&!Array.isArray(row.removed)))throw Error('Native snapshot inventory owner mismatch');
    for(const resource of row.removed??[]){if(!word(resource)||seen.has(resource)||!node.local.bins.has(resource))throw Error('Invalid native inventory removal');seen.add(resource);node.local.bins.delete(resource);}
    for(const bin of row.bins){if(!Array.isArray(bin)||bin.length!==3||!word(bin[0])||seen.has(bin[0]))throw Error('Invalid native snapshot resource identity');seen.add(bin[0]);node.local.set(...bin);}
    restoreFlags(node,row);
    restoreRuntime(node,row);
   }
   pending.set(saved.lot,{asset:saved.asset,...tree});
  }
  // Reject malformed saves before changing any current live inventory.
  uniqueRuntimeReferences(pending);
  poolReferences(pending,pool);
  this.lots=pending;this.events=events;this.pool=pool;return this;
 }
}
