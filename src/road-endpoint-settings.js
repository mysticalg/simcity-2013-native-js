const f=Math.fround,integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),fields=['distance0','radius8','square12','radius16','height20'];
export const NATIVE_ENDPOINT_SETTING_RECORDS=Object.freeze(['2078','20b0','20e8','2120','2158','2190','21c8']);
// Original constructor section 007d654e..007d6871 initializes these seven
// inline records. Unconsumed padding has no browser field. This is not the
// full tool constructor and assigns no gesture names to the raw offsets.
export function nativeRoadEndpointSettings(){return Object.fromEntries(NATIVE_ENDPOINT_SETTING_RECORDS.map(key=>[key,{distance0:0,flag4:0,flag5:1,radius8:0,square12:4096,radius16:0,height20:2.5,mask:Array(8).fill(0)}]));}
// A limited bridge for recovered endpoint/family lookups over recovered installed
// definitions. It does not fabricate missing definitions or answer other
// property queries with false absence, nor assign native kind indices.
export function nativeRoadEndpointPropertyContainer(catalog,resource){if(!catalog||!Array.isArray(catalog.fields)||!catalog.definitions||catalog.unresolved?.[resource]||!Object.hasOwn(catalog.definitions,resource))throw Error('Resolved original endpoint-property definition required');const values=catalog.definitions[resource];return{get(identity){if(!integer(identity,0,0xffffffff))throw Error('Original endpoint property identity required');const key=identity.toString(16).padStart(8,'0');if(!catalog.fields.includes(key))throw Error('Endpoint property lookup outside recovered fields');return values[key]??null;}};}
function valid(record){return record&&fields.every(key=>finite(record[key]))&&['flag4','flag5'].every(key=>integer(record[key],0,255))&&Array.isArray(record.mask)&&record.mask.length===8&&record.mask.every(n=>integer(n,0,0xffffffff));}
function copy(target,source){for(const key of[...fields,'flag4','flag5'])target[key]=source[key];for(let i=0;i<8;i++)target.mask[i]=source.mask[i];}
function floatProperty(container,identity){if(container===null)return null;if(typeof container?.get!=='function')throw Error('Original endpoint-setting property container required');const value=container.get(identity);if(value===null)return null;if(!integer(value?.type,0,0xffff))throw Error('Original typed endpoint-setting property required');if(value.type!==13)return null;if(!integer(value.flags,0,0xffff))throw Error('Original endpoint-setting property flags required');const number=value.flags&0x30?value.value?.[0]:value.value;if(!finite(number))throw Error('Original endpoint-setting Float value required');return f(number);}
// Seven-record configuration effects of 007d0820 sections
// 007d13a6..007d16bc and 007d2048..007d20e5. Mask production (00826f70)
// and the three actual property containers remain explicit bindings.
export function nativeConfigureRoadEndpointSettings(records,providers){
 if(!records||!NATIVE_ENDPOINT_SETTING_RECORDS.every(key=>valid(records[key]))||typeof providers?.getMask!=='function')throw Error('Original endpoint-setting records and mask producer required');for(const name of['profile','secondary','tool'])if(providers[name]!==null&&typeof providers[name]?.get!=='function')throw Error('Original endpoint-setting property bindings required');
 const mask=providers.getMask(providers.profile);if(!Array.isArray(mask)||mask.length!==8||!mask.every(n=>integer(n,0,0xffffffff)))throw Error('Original eight-word endpoint mask required');const base=records['2078'];base.distance0=f(.2);let value=floatProperty(providers.profile,0x0ddee949);if(value!==null)base.distance0=value;base.radius8=f(.2);for(let i=0;i<8;i++)base.mask[i]=mask[i];base.flag4=1;base.radius16=4;value=floatProperty(providers.profile,0x0ddee941);if(value!==null)base.radius16=value;base.height20=8;value=floatProperty(providers.profile,0x0fe3c19e);if(value!==null)base.height20=value;else{value=floatProperty(providers.profile,0x0e028a11);if(value!==null)base.height20=f(value+1);}
 const b=records['20b0'];copy(b,base);b.flag4=0;b.flag5=0;const c=records['20e8'];copy(c,base);b.distance0=8;b.radius16=8;value=floatProperty(providers.secondary,0x0eb861de);if(value!==null)c.distance0=value;value=floatProperty(providers.secondary,0x0eb86175);if(value!==null)c.radius16=value;
 // Preserve read-only Float words d29de0/d29ddc; rounding decimal .24
 // or .0576 independently selects the neighboring Float values.
 const d=records['2120'];copy(d,base);d.distance0=0.24000000953674316;d.radius16=0.24000000953674316;const e=records['2158'];copy(e,base);e.radius16=f(.2);d.flag4=0;d.square12=0.057600002735853195;e.flag4=0;
 const g=records['2190'];copy(g,base);value=floatProperty(providers.tool,0x0dd1bbb6);if(value!==null)g.distance0=value;g.flag4=1;value=floatProperty(providers.tool,0x0dca1538);if(value!==null)g.radius16=value;copy(records['21c8'],g);return records;
}
