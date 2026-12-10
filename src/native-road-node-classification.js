import {nativeRoadKeyArray} from './road-connection-mask.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
function difference(a,b,half){const period=f(half*2),delta=a-b;return f(Math.abs(f(delta)-Math.floor(delta/period+.5)*period));}
function oneSided(definition){if(definition?.properties===null)return false;if(typeof definition?.properties?.get!=='function')throw Error('Original node direction property container required');const p=definition.properties.get(0x0f9b2e0f);if(p===null||p?.type!==1)return false;const value=p.flags&0x30?p.value?.[0]:p.value;if(typeof value==='boolean')return value;if(!Number.isInteger(value)||value<0||value>255)throw Error('Original node direction Bool required');return value!==0;}
//The consumed routing outputs of006ca0d0: two through-pairs and each
//incident record's raw connection kind. Signal priority/timer fields and
//the final006c8d00 graphics publication have their separate consumers.
export function nativeRoadNodeClassification(record,definitions,configuration,{anglePi}={}){
 const rows=record?.records,n=rows?.length;
 if(!Array.isArray(rows)||n<2||n>4||!Array.isArray(record.pathAngles)||record.pathAngles.length!==n||!Array.isArray(record.slotRecordIndices)||record.slotRecordIndices.length!==4||typeof definitions?.get!=='function'||typeof configuration?.get!=='function'||!finite(anglePi))throw Error('Original node connection classification inputs required');
 const result={graphNode:record.node,paths:rows.map((row,i)=>({encoded:row.encoded,angle:record.pathAngles[i]})),throughPairs:[[-1,-1],[-1,-1]],connectionKinds:Array(n).fill(5)};
 if(n===2){result.connectionKinds.fill(1);return result;}
 const first=nativeRoadKeyArray(configuration,0x0d48b8c3),second=nativeRoadKeyArray(configuration,0x0d48d2ea),classes=nativeRoadKeyArray(configuration,0x0d48b8da);
 if(first.length!==second.length||first.length!==classes.length)throw Error('Aligned original node road-pair rule columns required');
 const identities=rows.map(row=>{
  const definition=definitions.get(row.kind);if(!word(definition?.identity))throw Error('Actual original node connection definition identity required');
  if(!first.some(key=>key[0]===definition.identity)&&!second.some(key=>key[0]===definition.identity))throw Error('Original node connection family assignment is unresolved');
  return definition.identity;
 });
 const rule=(a,b)=>{let value=0x7880727a;for(let i=0;i<first.length;i++)if(first[i][0]===a&&second[i][0]===b||first[i][0]===b&&second[i][0]===a)value=classes[i][0];return value;};
 const path=i=>rows[i].encoded>>>1;
 const oneWayCounts=()=>{let starts=0,ends=0;for(const row of rows)if(oneSided(definitions.get(row.kind))){if(row.encoded&1)ends++;else starts++;}return {starts,ends};};
 if(n===3){
  const distances=[difference(record.pathAngles[0],record.pathAngles[1],anglePi),difference(record.pathAngles[1],record.pathAngles[2],anglePi),difference(record.pathAngles[2],record.pathAngles[0],anglePi)];
  const pair=distances[0]>=distances[1]&&distances[0]>=distances[2]?[0,1,2]:distances[1]>=distances[0]&&distances[1]>=distances[2]?[1,2,0]:[2,0,1];
  const[a,b,c]=pair;result.throughPairs=[[path(a),path(b)],[path(c),-1]];result.connectionKinds[a]=result.connectionKinds[b]=1;result.connectionKinds[c]=3;
  const rules=[rule(identities[c],identities[a]),rule(identities[c],identities[b])];
  if(rules.some(value=>value===0xbe4e076a||value===0xa1d530d9)){
   const counts=oneWayCounts();result.connectionKinds.fill(counts.starts===2&&counts.ends===1?1:5);
  }else if(rules.every(value=>value!==0x7880727a)){
   if(rules.includes(0xa14d1844)){result.connectionKinds[a]=result.connectionKinds[b]=2;result.connectionKinds[c]=4;}
   else if(rules.includes(0x2f056c5d))result.connectionKinds.fill(3);
  }
  return result;
 }
 const order=record.slotRecordIndices;if(order.some(i=>!Number.isInteger(i)||i<0||i>=4))throw Error('Actual four-arm original node order required');
 result.throughPairs=[[path(order[0]),path(order[2])],[path(order[1]),path(order[3])]];
 const rules=[rule(identities[order[0]],identities[order[1]]),rule(identities[order[2]],identities[order[1]]),rule(identities[order[0]],identities[order[3]]),rule(identities[order[2]],identities[order[3]])];
 if(rules.includes(0xa1d530d9)){result.connectionKinds.fill(5);return result;}
 if(rules.includes(0xbe4e076a)){const counts=oneWayCounts();result.connectionKinds.fill(counts.starts===3&&counts.ends===1?1:5);return result;}
 const complete=rules.every(value=>value!==0x7880727a);
 if(complete&&!rules.includes(0xa14d1844)){result.connectionKinds.fill(3);return result;}
 let selectedPath=0,bestWidth=f(3.4028234663852886e38),bestRaw10=bestWidth;
 for(const index of order){const definition=definitions.get(rows[index].kind);if(![definition?.width,definition?.raw10].every(finite))throw Error('Original finalized node width and raw10 fields required');if(f(definition.width)<=bestWidth&&f(definition.raw10)<bestRaw10){bestWidth=f(definition.width);bestRaw10=f(definition.raw10);selectedPath=path(index);}}
 const firstPair=result.throughPairs[0].includes(selectedPath),major=complete?4:3,minor=complete?2:1;
 result.connectionKinds[order[0]]=result.connectionKinds[order[2]]=firstPair?major:minor;
 result.connectionKinds[order[1]]=result.connectionKinds[order[3]]=firstPair?minor:major;
 return result;
}
