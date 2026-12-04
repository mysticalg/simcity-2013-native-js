import {initializeResourceBins} from './resource-init.js';

// Construction-stage topology only. No simulation flags, events, scheduling,
// world placement or sink-change notifications are invented here.
export function createNativeUnitTree(secondaryData, resourceData, asset, {maxUnits=128}={}) {
  if(!Number.isInteger(maxUnits)||maxUnits<1)throw Error('Invalid native unit tree bound');
  const nodes=[];
  const byUnit=new Map();
  for(const [key,entry] of Object.entries(secondaryData.assets)) {
    const list=byUnit.get(entry.unitId)||[];list.push(key);byUnit.set(entry.unitId,list);
  }
  function create(key,parent,attachment,ancestors) {
    const declaration=secondaryData.assets[key],resources=resourceData.assets[key];
    if(!declaration||!resources||resources.unit!==declaration.unitId)throw Error('Missing matching native secondary-unit definition');
    if(ancestors.has(declaration.unitId))throw Error('Cyclic native secondary-unit tree');
    if(nodes.length>=maxUnits)throw Error('Native secondary-unit tree exceeds bound');
    const {bins}=initializeResourceBins(resources);
    const node={id:nodes.length,asset:key,unitId:declaration.unitId,parent:parent?.id??null,attachment:attachment?structuredClone(attachment):null,local:bins,connected:[],children:[]};
    nodes.push(node);
    if(parent){parent.children.push(node);if(attachment.connected){node.connected.push(parent);parent.connected.push(node);}}
    const next=new Set([...ancestors,declaration.unitId]);
    for(const row of declaration.secondary) {
      if(!Array.isArray(row.key)||row.key.length!==3||row.unitId!==(row.key[0]>>>0).toString(16).padStart(8,'0')||![0,0xb1b104].includes(row.key[1])||![0,0x40e0c000].includes(row.key[2]))
        throw Error('Unsupported native secondary-unit key or group');
      if(row.chance!==1)throw Error('Unresolved native secondary-unit creation chance');
      const candidates=byUnit.get(row.unitId);
      if(candidates?.length!==1)throw Error('Missing or ambiguous native secondary unit');
      create(candidates[0],node,row,next);
    }
    return node;
  }
  const root=create(asset,null,null,new Set());
  return {root,nodes};
}
