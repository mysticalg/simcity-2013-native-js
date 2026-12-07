import {nativeReadRoadPropertyArrays} from './road-property-arrays.js';

const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const optionalAliases=new Set([0xe26f07ce,0xaadf2ef2,0x687c8edc,0x8654d58b]);

// 006b7710 clears the map, then 006b6bc0 visits visual and bundle containers
// in order. Repeated aliases overwrite earlier targets, including zero.
export function nativeReadUnitSoundAliases(containers){
  if(!Array.isArray(containers))throw Error('Original sound property containers required');
  const aliases=new Map();
  for(const properties of containers){
    const {count,values}=nativeReadRoadPropertyArrays(properties,[
      {identity:0x0ce4a3c9,type:0x20},{identity:0x0ce4a3e2,type:0x20},
    ]);
    for(let i=0;i<count;i++){
      const from=values[0][i],to=values[1][i];
      if(![from,to].every(key=>Array.isArray(key)&&key.length===3&&key.every(uint)))throw Error('Original sound alias Keys required');
      aliases.set(from[0],to[0]);
    }
  }
  return aliases;
}

// Explicit static-property adapter, preserving every original parent owner.
// Runtime addons/replacement must supply their current containers instead.
export function nativeStaticUnitSoundAliases(source,asset){
  const entry=source?.format===1&&source.assets?.[asset];
  if(!entry||!Array.isArray(entry.bundles))throw Error('Original unit sound source required');
  const owners=new Map(),pending=new Set();
  function container(name){
    if(pending.has(name))throw Error('Cyclic original sound property inheritance');
    if(owners.has(name))return owners.get(name);
    const row=source.containers?.[name];
    if(!row||!row.properties||!(row.parent===null||typeof row.parent==='string'))throw Error('Missing original sound property owner');
    pending.add(name);
    const parent=row.parent===null?null:container(row.parent);
    const owner={getOwned(identity){
      const value=row.properties[identity.toString(16).padStart(8,'0')];
      return value===undefined?parent?.getOwned(identity)??null:{owner,value};
    }};
    pending.delete(name);owners.set(name,owner);return owner;
  }
  return nativeReadUnitSoundAliases([entry.visual,...entry.bundles].map(container));
}

// 006b5cf0's complete alias/zero-target exclusion. A mapped nonzero target or
// other identity needs native sound-object/view/eligibility/playback consumers;
// false must never be silently treated as successful playback.
export function nativeUnitSoundEventIgnored(event,aliases){
  if(event?.type!==3||!uint(event.value)||!(aliases instanceof Map)||
      [...aliases].some(([key,value])=>!uint(key)||!uint(value)))throw Error('Original unit sound event and alias state required');
  return aliases.has(event.value)?aliases.get(event.value)===0:optionalAliases.has(event.value)||event.value===0;
}
