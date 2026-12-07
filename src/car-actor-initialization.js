const f=Math.fround;
const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));

function scalar(properties,key,type){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original typed actor properties required');
 const property=properties.get(key);
 if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original actor property type required');
 if(property.type!==type)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original actor property storage flags required');
 const value=property.flags&0x30?property.value?.[0]:property.value;
 if(type===32){if(!Array.isArray(value)||value.length!==3||!value.every(word))throw Error('Original actor resource Key required');}
 else if(!Number.isInteger(value)||value<0||value>255)throw Error('Original actor Boolean byte required');
 return value;
}

// 00c275c0. Parameters are a center and a variation, not minimum/maximum.
// Keep the x87 expression's order; unlike 00c27580 there is no intermediate
// Float32 store of the varied amount before the center is added.
export function nativeReferenceActorValue(center,variation,reference){
 if(![center,variation].every(finite)||!signed(reference?.slot)||reference.slot<0||!word(reference.stamp))throw Error('Original actor variation and lifetime reference required');
 center=f(center);variation=f(variation);
 const first=Math.imul((reference.slot^0x811c9dc5)>>>0,0x1000193);
 const hash=Math.imul((first^reference.stamp)>>>0,0x1000193)|0;
 const fraction=hash*2**-32+.5;
 return f((center-variation)+((center+variation)-(center-variation))*fraction);
}

// Complete 0083c760. This resets the actor's base interface and initializes
// its +34/+38/+3c attributes. It does NOT advance the destination sink type.
export function nativeInitializeTransportActorAttributes(common,id,providers){
 if(!signed(id)||id<0||!signed(common?.entryIndex)||!providers||['transactionReference','resolveTransactionReference','getBaseActor','resetBaseActor','shapeForEntry'].some(key=>typeof providers[key]!=='function'))throw Error('Original common record and base-actor initialization providers required');
 if(common.entryIndex<0)return false;
 const reference=providers.transactionReference(id);
 const resolved=providers.resolveTransactionReference(reference);
 if(!signed(resolved))throw Error('Original actor reference resolution required');
 if(resolved!==id)return false;
 const actor=providers.getBaseActor(id);
 if(!actor||typeof actor!=='object')throw Error('Original base actor required');
 providers.resetBaseActor(actor);
 const shape=providers.shapeForEntry(common.entryIndex);
 if(!Array.isArray(shape?.attribute34)||!Array.isArray(shape.attribute38)||shape.attribute34.length!==2||shape.attribute38.length!==2||![...shape.attribute34,...shape.attribute38].every(finite))throw Error('Original transport shape attributes required');
 actor.attribute34=nativeReferenceActorValue(...shape.attribute34,reference);
 actor.attribute38=Math.max(f(1/65536),nativeReferenceActorValue(...shape.attribute38,reference));
 actor.inverse38=f(1/actor.attribute38);
 return true;
}

// 0083c850 + complete 0071e650, including 0089da60's sink guard/arguments.
// Visual registration and sink notification are actual consumers supplied by
// the scene owner; neither missing consumer is replaced with a no-op.
export function nativeInitializeCarSink(actor,common,id,providers){
 if(!actor||!Number.isInteger(actor.controlByte)||actor.controlByte<0||actor.controlByte>255||!signed(common?.sinkIndex)||!signed(common.entryIndex)||!signed(id)||id<0||!providers||['sinkForIndex','transactionForId','resourceIdentity','registerVisual','notifySink'].some(key=>typeof providers[key]!=='function'))throw Error('Original car actor, common record and sink initialization providers required');
 const getSink=()=>{
  const sink=providers.sinkForIndex(common.sinkIndex);
  if(!sink||!word(sink.identity)||!(sink.properties===null||typeof sink.properties?.get==='function'))throw Error('Original sink definition and typed visual properties required');
  return sink;
 };
 actor.flag5c=scalar(getSink().properties,0x0f111376,1)??0;
 const sink=getSink(),properties=sink.properties;
 let key=scalar(properties,0x0f8f42d1,32),remaining=true;
 // A present Key whose identity is zero also tries the fallback property.
 if(!key?.[0]){key=scalar(properties,0x0f8f86c5,32);remaining=false;}
 let resourceBudget=1;
 if(key?.[0]){
  const transaction=providers.transactionForId(id);
  if(!Array.isArray(transaction?.bins)||transaction.bins.length>100000)throw Error('Original carried transaction bins required');
  for(const bin of transaction.bins){
   if(!signed(bin?.index)||bin.index<0||!signed(bin.amount)||!signed(bin.capacity))throw Error('Original carried resource bin required');
   const identity=providers.resourceIdentity(bin.index);
   if(!word(identity))throw Error('Original carried resource identity required');
   if(identity===key[0]){resourceBudget=((remaining?bin.capacity-bin.amount:bin.amount)+1)|0;break;}
  }
 }
 const a=scalar(properties,0x0d96aec4,1)??0;
 const b=scalar(properties,0x0e38c23f,1)??0;
 const c=scalar(properties,0x0e576bb5,1)??1;
 const d=scalar(properties,0x0f692473,1)??0;
 const e=scalar(properties,0x10808687,1)??0;
 actor.resourceBudget=resourceBudget;
 // Native ADD BL,BL operations wrap to a byte at every step. The first
 // Boolean is deliberately NOT normalized; authored byte values survive.
 let flags=(e*2)&255;
 flags=((flags*2)|(d&1))&255;
 flags=((flags*4)|(c&1))&255;
 flags=((flags*2)|(b&1))&255;
 flags=((flags*2)|(a&1))&255;
 flags=(flags*2)&255;
 actor.controlByte=flags|(actor.controlByte&0x51);
 if(common.sinkIndex>=0)providers.registerVisual(id,common.entryIndex,getSink().identity);
 providers.notifySink(id,common.sinkIndex);
 return actor;
}
