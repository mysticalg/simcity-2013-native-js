import {gunzipSync} from 'node:zlib';

export const MAX_CITY_SAVE_BYTES=16*1024*1024;
const MAX_WIRE_BYTES=2*1024*1024;

// Full simulation checkpoints replace per-frame command uploads. Bound both
// compressed input and expanded JSON before constructing the native owners.
export async function readCitySaveBody(req){
 const encoding=req.headers['content-encoding']??'identity';
 if(!['identity','gzip'].includes(encoding))throw Object.assign(Error('unsupported_encoding'),{status:415});
 const chunks=[];let size=0;
 for await(const chunk of req){
  size+=chunk.length;
  if(size>(encoding==='gzip'?MAX_WIRE_BYTES:MAX_CITY_SAVE_BYTES))throw Object.assign(Error('body_too_large'),{status:413});
  chunks.push(chunk);
 }
 let data=Buffer.concat(chunks);
 if(encoding==='gzip')try{data=gunzipSync(data,{maxOutputLength:MAX_CITY_SAVE_BYTES});}
 catch(error){throw Object.assign(Error(error.code==='ERR_BUFFER_TOO_LARGE'?'body_too_large':'invalid_command'),{status:error.code==='ERR_BUFFER_TOO_LARGE'?413:400});}
 try{return JSON.parse(data.toString('utf8'));}catch{throw Object.assign(Error('invalid_command'),{status:400});}
}

export function validateCitySave(previous,next,makeCity){
 if(next?.format!==1)throw Error('invalid_command');
 const before=typeof previous==='string'?JSON.parse(previous):previous;
 // Updating code must never silently retire owned inventories, map changes,
 // source lifetimes or traffic when a stale/incompatible frontend saves.
 for(const key of ['nativeUnits','nativeHidden','nativeGlobals','nativeMaps','nativeTraffic'])
  if(before?.[key]&&!next[key])throw Error('invalid_command');
 if(Object.hasOwn(before?.nativeTraffic?.transport?.road??{},'primaryBacking')&&
    !Object.hasOwn(next.nativeTraffic?.transport?.road??{},'primaryBacking'))throw Error('invalid_command');
 if(before?.nativeGlobals){
  const old=before.nativeGlobals,now=next.nativeGlobals;
  if(!Array.isArray(now.resources)||old.resources.some(resource=>!now.resources.includes(resource))||
     old.controlWords!==undefined&&now.controlWords===undefined)throw Error('invalid_command');
 }
 if(before?.nativeUnits?.unitPool&&!next.nativeUnits?.unitPool)throw Error('invalid_command');
 if(before?.nativeHidden){
  const key=row=>JSON.stringify(row.runtime?.reference);
  const current=new Map((next.nativeHidden.records??[]).map(row=>[key(row),row]));
  for(const row of before.nativeHidden.records??[]){
   const now=current.get(key(row));
   if(now&&['countCache','ruleInstances'].some(field=>row[field]!==undefined&&now[field]===undefined))throw Error('invalid_command');
  }
 }
 try{return makeCity(next).serialize();}catch{throw Error('invalid_command');}
}
