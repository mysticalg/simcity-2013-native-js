const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function oneSided(properties){
 if(properties===null)return false;
 const row=properties.get(0x0f9b2e0f);if(row===null||row.type!==1)return false;
 const value=row.flags&0x30?row.value?.[0]:row.value;
 if(typeof value==='boolean')return value;
 if(!Number.isInteger(value)||value<0||value>255)throw Error('Original one-sided road Boolean required');return value!==0;
}

//Complete006C7170. The opposite through-pair is emitted in the actual
//node-record order, retaining encoded endpoint bits from its incidence ring.
export function nativeRoadNodeOppositePaths(manager,node,path){
 if(!(manager?.nodes instanceof Map)||!signed(node)||node<0||!signed(path)||path<0)throw Error('Actual original node/path lookup required');
 const record=manager.nodes.get(node),result=[-1,-1];if(record===undefined)return result;
 if(!Array.isArray(record.throughPairs)||record.throughPairs.length!==2||record.throughPairs.some(pair=>!Array.isArray(pair)||pair.length!==2||!pair.every(signed))||!Array.isArray(record.records))throw Error('Original node through-pairs and path records required');
 const which=record.throughPairs[0].includes(path)?1:record.throughPairs[1].includes(path)?0:-1;
 if(which<0)return result;
 let count=0;
 for(const row of record.records){
  if(!signed(row.encoded)||row.encoded<0)throw Error('Original node encoded incidence path required');
  if(record.throughPairs[which].includes(row.encoded>>1)){
   if(count===2)throw Error('Original opposite node pair overflow');result[count++]=row.encoded;
  }
 }
 return result;
}

//Complete006C79E0. It combines the opposite through-pair's direction flags
//and family2C7C7986 membership. Absence is the original true return branch,
//rather than an invented claim that every registered junction is traversable.
export function nativeVehicleNodePathPredicate(manager,node,path){
 const opposite=nativeRoadNodeOppositePaths(manager,node,path);
 if(opposite.every(encoded=>encoded===-1))return true;
 const graph=manager.graph,mask=manager.nodePathFamilyMask,definitions=manager.definitions;
 if(!Array.isArray(graph?.paths)||!Array.isArray(graph.nodeKinds)||!Array.isArray(mask)||mask.length!==8||!mask.every(word)||typeof definitions?.get!=='function')throw Error('Original node graph, family mask and road property owners required');
 let count=0;const sides=[-1,-1],outside=[false,false];
 for(const[index,encoded]of opposite.entries()){
  const id=encoded>>1;if(id===-1)continue;
  const row=graph.paths[id],kind=graph.nodeKinds[row?.nodeRecord];
  if(!Array.isArray(row?.nodes)||row.nodes.length!==2||!word(kind))throw Error('Original opposite path topology/kind required');
  const definition=definitions.get(kind);
  if(definition?.properties!==null&&typeof definition?.properties?.get!=='function')throw Error('Original visual road direction property owner required');
  if(oneSided(definition.properties)){
   count++;sides[index]=row.nodes[0]===node?0:row.nodes[1]===node?1:-1;
  }
  outside[index]=kind>=256||!(mask[kind>>>5]&(1<<(kind&31)));
 }
 if(count===2&&sides[0]!==sides[1])return false;
 return outside[0]||outside[1];
}
