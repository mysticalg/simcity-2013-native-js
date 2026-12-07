import {nativeWorldCircleMapRegion} from './unit-map-regions.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const sum=values=>{let result=0n;for(const value of values)result+=BigInt(value);return result;};
const digest=async buffer=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(n=>n.toString(16).padStart(2,'0')).join('');

export async function loadNativeCityMaps(definitions,siteKey,readBuffer){
 const site=definitions?.sites?.find(site=>site.key===siteKey);if(!site||typeof readBuffer!=='function')throw Error('Original native map site and buffer loader required');
 const fields=await Promise.all(site.fields.map(async field=>{
  const buffer=await readBuffer(field.file);if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==field.width*field.height*4||await digest(buffer)!==field.sha256)throw Error('Original native map bootstrap content differs');
  const values=new Int32Array(field.width*field.height),view=new DataView(buffer);for(let i=0;i<values.length;i++)values[i]=view.getInt32(i*4,true);
  return {resource:field.resource,sha256:field.sha256,values};
 }));
 return new NativeCityMaps(definitions,siteKey,fields);
}

// City-owned original map fields; only a fresh city initializes from the
// source bootstrap. Restores apply saved deltas over the same pinned baseline.
export class NativeCityMaps{
 constructor(definitions,siteKey,fields){
  const site=definitions?.sites?.find(site=>site.key===siteKey);
  if(definitions?.format!==1||!site||!Array.isArray(fields)||fields.length!==site.fields.length||fields.length!==definitions.resources.length||new Set(fields.map(row=>row.resource)).size!==fields.length)throw Error('Original selected map definitions and complete site buffers required');
  this.definitions=definitions;this.site=site;this.fields=new Map();this.baselines=new Map();
  for(const field of site.fields){
   const input=fields.find(row=>row.resource===field.resource),definition=definitions.maps[field.resource.toString(16).padStart(8,'0')];
   if(!input||input.sha256!==field.sha256||!(input.values instanceof Int32Array)||input.values.length!==field.width*field.height||sum(input.values).toString()!==field.total||!definition||!signed(definition.capacity)||definition.capacity<0||field.width!==definitions.bounds[0]||field.height!==definitions.bounds[1])throw Error('Invalid original native map bootstrap field');
   this.baselines.set(field.resource,new Int32Array(input.values));this.fields.set(field.resource,{width:field.width,height:field.height,capacity:definition.capacity,values:new Int32Array(input.values),total:BigInt(field.total),revision:0});
  }
 }
 regions(asset,position){
  const regions=this.definitions.assets[asset]?.regions,area=this.definitions.playArea,bounds=this.definitions.bounds,f=Math.fround;
  if(!Array.isArray(regions)||regions.length!==4||!Array.isArray(area)||area.length!==6)throw Error('Original Unit map-region definition required');
  const cell=area.map(f);cell[3]=f(f(f(area[3]-area[0])/bounds[0])+f(area[0]));cell[4]=f(f(f(area[4]-area[1])/bounds[1])+f(area[1]));
  return regions.map(region=>{if(region[1]!==0)throw Error('Unsupported original non-circular Unit region');return nativeWorldCircleMapRegion(position,region[0],cell,bounds[0],bounds[1]);});
 }
 snapshot(){
  if(this.fields.size!==this.site.fields.length)throw Error('Native map snapshot coverage differs');
  const fields=this.site.fields.map(source=>{
   const field=this.fields.get(source.resource),baseline=this.baselines.get(source.resource),changes=[];
   if(!field||!(field.values instanceof Int32Array)||field.values.length!==baseline.length||!word(field.revision)||typeof field.total!=='bigint'||sum(field.values)!==field.total)throw Error('Invalid current native map field');
   for(let i=0;i<baseline.length;i++)if(field.values[i]!==baseline[i])changes.push([i,field.values[i]]);
   return {resource:source.resource,sha256:source.sha256,total:field.total.toString(),revision:field.revision,changes};
  });
  return {format:1,origin:{site:this.site.key,sha256:this.site.sourceSha256},fields};
 }
 restore(snapshot){
  if(snapshot?.format!==1||snapshot.origin?.site!==this.site.key||snapshot.origin?.sha256!==this.site.sourceSha256||!Array.isArray(snapshot.fields)||snapshot.fields.length!==this.site.fields.length)throw Error('Native map snapshot belongs to another source site');
  const pending=new Map(),seen=new Set();
  for(const row of snapshot.fields){
   const source=this.site.fields.find(field=>field.resource===row.resource),baseline=this.baselines.get(row.resource),definition=this.definitions.maps[row.resource?.toString(16).padStart(8,'0')];
   if(!source||seen.has(row.resource)||row.sha256!==source.sha256||!word(row.revision)||typeof row.total!=='string'||!/^[-]?\d{1,20}$/.test(row.total)||!Array.isArray(row.changes)||row.changes.length>baseline.length)throw Error('Invalid native map snapshot field');
   seen.add(row.resource);const values=new Int32Array(baseline),indices=new Set();
   for(const change of row.changes){if(!Array.isArray(change)||change.length!==2||!Number.isInteger(change[0])||change[0]<0||change[0]>=values.length||indices.has(change[0])||!signed(change[1]))throw Error('Invalid native map snapshot change');indices.add(change[0]);values[change[0]]=change[1];}
   const total=BigInt(row.total);if(total!==sum(values))throw Error('Native map snapshot total differs');
   pending.set(row.resource,{width:source.width,height:source.height,capacity:definition.capacity,values,total,revision:row.revision});
  }
  this.fields=pending;return this;
 }
}
