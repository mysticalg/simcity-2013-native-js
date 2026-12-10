const f=Math.fround;
// 0073324C..007332B0 initializes these four Float fields from immutable
// D22DEC/CF8D64/D26988/D2B86C. 007334B7 then passes handler+23C to
// 0089BFB0, which replaces each field only for an actual Float property.
// The source verifier records the exact code and read-only section hashes.
const fields=[['turnSpeed23c',0x0e39e666,f(.55)],['turnSpeed240',0x0e39e66c,f(.3)],['turnSpeed244',0x0e39e671,f(.15)],['turnSpeed248',0x0e3a0910,f(.05)]];
export function nativeCarJunctionSpeedConfiguration(properties){
 if(properties!==null&&typeof properties?.get!=='function')throw Error('Original junction-speed property owner required');
 return Object.fromEntries(fields.map(([name,id,initial])=>{
  const row=properties?.get(id);if(row==null||row.type!==13)return[name,initial];
  const value=row.flags&0x30?row.value?.[0]:row.value;
  if(!Number.isFinite(value)||!Number.isFinite(f(value)))throw Error('Original junction-speed Float value required');
  return[name,f(value)];
 }));
}
