const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function value(property){
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original scene property storage required');
 return property.flags&0x30?property.value?.[0]:property.value;
}
//006807C0, called for each actual GLOBAL core entry by the scene initializer.
//432130 requires a Key32 before its explicit appearance path. Otherwise the
//three HasProperty calls use presence, irrespective of type or contents.
export function nativeCoreTransportScene(visual,appearanceForKey){
 if(!visual?.properties||typeof visual.resource!=='string')throw Error('Original global-entry visual property owner required');
 const fields=visual.properties;
 for(const identity of ['0f1cd1f5','0d8c29c3','00f9efbb','0d897169','0c36d30d'])if(!Object.hasOwn(fields,identity))throw Error('Complete original scene appearance property coverage required');
 const enabled=fields['0f1cd1f5'];let enabledByte=1;
 if(enabled?.type===1){const raw=value(enabled);if(!Number.isInteger(raw)&&typeof raw!=='boolean'||Number(raw)<0||Number(raw)>255)throw Error('Original scene Bool byte required');enabledByte=Number(raw);}
 const explicit=fields['0d8c29c3'];let key=null;
 if(explicit?.type===32){key=value(explicit);if(!Array.isArray(key)||key.length!==3||!key.every(word))throw Error('Original scene appearance Key required');}
 else if(['00f9efbb','0d897169','0c36d30d'].some(identity=>fields[identity]!==null&&fields[identity]!==undefined)){
  const parts=visual.resource.split(':').map(part=>Number.parseInt(part,16));if(parts.length!==3||!parts.every(word))throw Error('Original visual property resource identity required');key=[parts[2],parts[0],parts[1]];
 }
 if(key===null)return{appearance:-1,enabledByte};
 if(typeof appearanceForKey!=='function')throw Error('Original registered scene appearance-key owner is not bound');
 const appearance=appearanceForKey(key);if(!Number.isInteger(appearance)||appearance< -1||appearance>0x7fffffff)throw Error('Actual original scene appearance index required');return{appearance,enabledByte};
}
