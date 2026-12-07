const f=Math.fround,MAX=f(3.4028234663852886e38);
const fields=[0x0c52409e,0x0c74595f,0x0c52409f,0x0c745960];
function scalar(properties,key,type){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original typed transport properties required');
 const property=properties.get(key);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original transport property type required');
 if(property.type!==type)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original transport property storage flags required');
 const value=property.flags&0x30?property.value?.[0]:property.value;
 if(type===57){if(!Array.isArray(value)||value.length!==6||!value.every(n=>Number.isFinite(n)&&Number.isFinite(f(n))))throw Error('Original transport visual bounds required');return value.map(f);}
 if(type===1){if(!Number.isInteger(value)||value<0||value>255)throw Error('Original transport Boolean byte required');return value;}
 if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original transport Float required');
 return f(value);
}
// Exact logical defaults constructed by 0083f530 for new 60-byte records.
function fresh(){return{attribute34:[0,0],attribute38:[0,0],field10:1,field14:1,range:[[MAX,MAX,MAX],[-MAX,-MAX,-MAX]],field30:0,field34:0,competition38:0};}

// 00841516..00841925 of 008412e0, including native vector resize semantics.
// Registry order is supplied by its actual owner, never sorted by asset ID.
// Retained records keep fields +10/+14/range when no property overwrites them.
export function nativeInitializeCarShapeTable(state,count,globalProperties,providers){
 if(!Array.isArray(state?.shapes)||state.shapes.length>100000||!Number.isInteger(count)||count<0||count>100000||typeof providers?.getEntry!=='function')throw Error('Original transport shape table and definition registry required');
 while(state.shapes.length<count)state.shapes.push(fresh());state.shapes.length=count;
 const defaults=fields.map(key=>scalar(globalProperties,key,13)??0),competition=scalar(globalProperties,0x0e324657,1)??0;
 for(let index=0;index<count;index++){
  const shape=state.shapes[index],entry=providers.getEntry(index);
  if(!shape||!Array.isArray(shape.range)||shape.range.length!==2||!shape.range.every(v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Number.isFinite(f(n))))||![shape.field10,shape.field14].every(n=>Number.isFinite(n)&&Number.isFinite(f(n)))||!entry||!('properties'in entry))throw Error('Original retained shape and simulation properties required');
  const values=[...defaults];shape.competition38=competition;
  if(entry.properties!==null){
   for(let field=0;field<4;field++){const value=scalar(entry.properties,fields[field],13);if(value!==null)values[field]=value;}
   const first=scalar(entry.properties,0x5e5c7dc5,13),second=scalar(entry.properties,0x0b080c67,13),byte=scalar(entry.properties,0x0e324657,1);
   if(first!==null)shape.field10=first;if(second!==null)shape.field14=second;if(byte!==null)shape.competition38=byte;
  }
  shape.attribute34=values.slice(0,2);shape.attribute38=values.slice(2);
  const visual=providers.getEntry(index);if(!visual||!('visualProperties'in visual))throw Error('Original transport visual properties required');
  const bounds=scalar(visual.visualProperties,0x00f9efba,57);
  if(bounds===null){shape.field30=2;shape.field34=-2;}
  else{shape.range=[bounds.slice(0,3),bounds.slice(3)];shape.field30=bounds[4];shape.field34=bounds[1];}
 }
 return state.shapes;
}

// Adapt recovered owned properties to the native lookup interface. The caller
// must pass the registry's actual order; the catalogue does not choose it.
export function nativeCarShapeInputs(catalog,orderedIdentities){
 if(catalog?.format!==1||!catalog.entries||!catalog.globalProperties||!Array.isArray(orderedIdentities)||orderedIdentities.length>100000||orderedIdentities.some(key=>typeof key!=='string'||!Object.hasOwn(catalog.entries,key)))throw Error('Recovered shape inputs and explicit registry identities required');
 const container=values=>values===null?null:{get(identity){const key=identity.toString(16).padStart(8,'0');if(!Object.hasOwn(values,key))throw Error('Transport shape lookup outside recovered properties');return values[key];}};
 const entries=orderedIdentities.map(identity=>{const entry=catalog.entries[identity];return {properties:container(entry.properties),visualProperties:entry.visual===null?null:container(entry.visualProperties)};});
 return {count:entries.length,globalProperties:container(catalog.globalProperties),getEntry(index){if(!Number.isInteger(index)||index<0||index>=entries.length)throw Error('Original transport shape entry required');return entries[index];}};
}
