// The native getters in this path are scalar. Preserve logical/visual owners;
// absence is known only for the fields the package extractor actually covered.
export function nativeCarAdmissionProperties(catalog,kind,identity,side){
 const fields={units:catalog?.unitFields,sinks:catalog?.sinkFields,entries:catalog?.entryFields}[kind],record=catalog?.[kind]?.[identity]?.[side];
 if(catalog?.format!==1||!Array.isArray(fields)||!record||typeof record.resource!=='string'||!record.properties||fields.some(field=>!Object.hasOwn(record.properties,field)))throw Error('Recovered car admission owner and covered fields required');
 const parts=record.resource.split(':'),group=Number.parseInt(parts[1],16),id=Number.parseInt(parts[2],16);
 if(parts.length!==3||![group,id].every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff))throw Error('Original car admission resource required');
 return {identity:id,group,get(key){
  if(!Number.isInteger(key)||key<0||key>0xffffffff)throw Error('Original car admission property identity required');
  const name=key.toString(16).padStart(8,'0');if(!fields.includes(name))throw Error('Car admission property has not been recovered');
  return record.properties[name];
 }};
}
