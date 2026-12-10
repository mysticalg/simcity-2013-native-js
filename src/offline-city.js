// Browser recovery belongs to the same authenticated shared city and revision.
// Native live-frame checkpoints retain exact actor/RNG/resource state; the
// server validates those at the same revision instead of replaying coarse time.
export class RegionCache {
  constructor(storage,namespace,identity){this.storage=storage;this.namespace=namespace;this.identity=identity;this.generations=new Map();}
  key(kind,region='',uid=''){if(!this.identity)throw Error('No verified city identity');return `simcity-recovery-v1:${this.namespace}:${this.identity}:${kind}:${region}:${uid}`;}
  raw(kind,region,uid){const text=this.storage.getItem(this.key(kind,region,uid));return text?JSON.parse(text):null;}
  read(kind,region,uid){
    if(!this.identity)return null;
    if(kind==='regions')return this.raw(kind,region,uid);
    const checkpoint=this.raw('city',region,uid);if(checkpoint)this.generations.set(this.key('city',region,uid),checkpoint.generation);if(kind==='city')return checkpoint?.city||null;
    const record=this.raw(kind,region,uid);
    return record?.revision===checkpoint?.city?.revision&&record?.generation===checkpoint?.generation?(kind==='draft'?record:record.value):checkpoint?.[kind]||null;
  }
  write(kind,value,region,uid){
    if(kind==='city')return this.commit(region,uid,value,null);
    if(kind==='batch')value={revision:this.read('city',region,uid)?.revision,value};
    if(kind!=='regions'){const key=this.key('city',region,uid);if(!this.generations.has(key))this.read('city',region,uid);value={...value,generation:this.generations.get(key)};}
    this.storage.setItem(this.key(kind,region,uid),JSON.stringify(value));
  }
  remove(kind,region,uid){
    if(!this.identity)return;
    if(kind==='city'||kind==='regions'){this.storage.removeItem(this.key(kind,region,uid));return;}
    const revision=this.read('city',region,uid)?.revision;
    this.storage.setItem(this.key(kind,region,uid),JSON.stringify(kind==='draft'?{revision,generation:this.generations.get(this.key('city',region,uid)),draft:[]}:{revision,generation:this.generations.get(this.key('city',region,uid)),value:null}));
  }
  // A single atomic checkpoint advances base and journal together. Older journal
  // records have a different revision and cannot be replayed over this base.
  commit(region,uid,city,draft){const key=this.key('city',region,uid),generation=crypto.randomUUID();this.storage.setItem(key,JSON.stringify({generation,city,draft,batch:null}));this.generations.set(key,generation);}
  pending(region,uid){const value=this.read('draft',region,uid);return value?.draft?.length?value:null;}
}

export function replayCityCommand(city,command){
  let result={ok:true};
  switch(command.type){
    case 'ticks':if(!Number.isSafeInteger(command.value)||command.value<1)throw Error('Invalid cached simulation time');city.tick(command.value);break;
    case 'road':result=city.road(command.a,command.b,command.sourceEntry,command.autoDemolish===true);break;
    case 'road-freeform':result=city.roadFreeform(command.anchors,command.sourceEntry,command.autoDemolish===true);break;
    case 'road-arc':result=city.roadArc(command.a,command.handle,command.b,command.sourceEntry,command.autoDemolish===true);break;
    case 'road-circle':result=city.roadCircle(command.a,command.b,command.sourceEntry,command.autoDemolish===true,command.constrain!==false,command.drawingPolicy??0);break;
    case 'road-rectangle':result=city.roadRectangle(command.a,command.b,command.sourceEntry,command.autoDemolish===true,command.square===true);break;
    case 'road-change':result=city.changeRoad(command.roadId,command.direction);break;
    case 'zone-area':result=city.zoneArea(command.a,command.b,command.category);break;
    case 'plop':result=city.plop(command.point,command.category,command.rotation,command.asset,command.autoDemolish===true,command.alignRoad===true,command.varietyPolicy===1?1:city.varietyPolicy);break;
    case 'toggle':result=city.toggleUnit(command.lotId);break;
    case 'bulldoze':result=city.bulldoze(command.point);break;
    case 'tax':if(!Number.isFinite(command.value)||command.value<0||command.value>20)throw Error('Invalid cached tax');city.tax=command.value;city.recompute();break;
    case 'speed':if(![0,1,3,10].includes(command.value))throw Error('Invalid cached speed');city.speed=command.value;break;
    default:throw Error('Unknown cached city command');
  }
  if(!result?.ok)throw Error('Cached command could not be restored: '+(result?.message||command.type));
}
