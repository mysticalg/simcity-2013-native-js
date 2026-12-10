function jsonSnapshot(value){
 if(value===null||typeof value!=='object'||Array.isArray(value))
  throw Error('Canonical native traffic snapshot object required');
 const encoded=JSON.stringify(value);
 if(encoded===undefined)throw Error('Canonical native traffic snapshot is unavailable');
 return JSON.parse(encoded);
}

function ownership(state){
 const pool=state?.nativeUnits?.pool;
 if(!pool||!Array.isArray(pool.stamps574)||!Array.isArray(pool.stamps584))
  throw Error('Actual City native Unit lifetime owner required');
 return {pool,units:state.nativeUnits,hidden:state.nativeHidden??null,
  globals:state.nativeGlobals??null,maps:state.nativeMaps??null};
}

// CityView reads these actual world outputs. The City tick owner alone calls
// advanceTick, while canonical core/transaction snapshots retain their owner.
export class NativeCityTraffic{
 constructor({city,core,pool,carWorld=null,pedestrianWorld=null,advanceTick,advanceFrame=null,snapshot,ownerState=city}){
  this.ownership=ownership(ownerState);
  if(!city||core?.transactions!==pool?.transactions||core?.deferred!==pool?.queue||
     !(pool.transactions instanceof Map)||!Array.isArray(pool.queue)||
     core.unitState574!==this.ownership.pool.stamps574||core.unitState584!==this.ownership.pool.stamps584||
     !carWorld&&!pedestrianWorld||typeof advanceTick!=='function'||typeof snapshot!=='function'||advanceFrame!==null&&typeof advanceFrame!=='function')
   throw Error('Actual shared City traffic core, worlds, tick and snapshot owners required');
  for(const world of [carWorld,pedestrianWorld]){
   if(world&&(world.core!==core||world.pool!==pool))throw Error('Traffic worlds must share the actual City transaction core and pool');
  }
  if(carWorld&&typeof carWorld.carScenes!=='function'||pedestrianWorld&&typeof pedestrianWorld.pedestrianScene!=='function')
   throw Error('Actual native car and pedestrian scene consumers required');
  this.city=city;
  this.core=core;
  this.pool=pool;
  this.carWorld=carWorld;
  this.pedestrianWorld=pedestrianWorld;
  this.advanceOwner=advanceTick;
  if(advanceFrame!==null)this.advanceFrame=delta=>this.advance(advanceFrame,delta);
  this.snapshotOwner=snapshot;
  this.attached=false;
  this.advancing=false;
 }

 matchesCity(){
  const state=this.ownership,city=this.city;
  return city.nativeUnits===state.units&&city.nativeUnits?.pool===state.pool&&
   (city.nativeHidden??null)===state.hidden&&(city.nativeGlobals??null)===state.globals&&
   (city.nativeMaps??null)===state.maps;
 }

 attach(){
  if(!this.matchesCity())throw Error('Traffic runtime cannot attach to replaced City native ownership');
  if(this.city.nativeTraffic&&this.city.nativeTraffic!==this)throw Error('City already has an attached native traffic runtime');
  this.city.nativeTraffic=this;
  this.attached=true;
  return this;
 }

 detach(){
  if(this.city.nativeTraffic===this)this.city.nativeTraffic=null;
  this.attached=false;
 }

 active(){
  return this.attached&&this.city.nativeTraffic===this&&this.matchesCity();
 }

 advanceTick(){
  return this.advance(this.advanceOwner);
 }

 advance(owner,...args){
  if(!this.active())throw Error('Current City native traffic ownership required before advancing');
  if(this.advancing)throw Error('Native traffic tick cannot recursively advance the same City');
  this.advancing=true;
  try{return owner(...args);}finally{this.advancing=false;}
 }

 carScenes(){
  return this.active()?(this.carWorld?.carScenes()??[]):[];
 }

 pedestrianScene(){
  return this.active()?(this.pedestrianWorld?.pedestrianScene()??null):null;
 }

 snapshot(){
  if(!this.active())throw Error('Current City native traffic ownership required before saving');
  return jsonSnapshot(this.snapshotOwner());
 }
}

// A restore factory prepares against the validated next-state owners before
// City changes any live references. Attachment occurs only after that commit.
export function prepareNativeCityTraffic(city,factory,state,snapshot=null){
 if(factory===undefined||factory===null){
  if(snapshot!==null)throw Error('Native traffic runtime factory is required to preserve this city save');
  return null;
 }
 if(typeof factory!=='function')throw Error('Native traffic runtime factory required');
 if(typeof factory.availableFor==='function'&&!factory.availableFor(state)){
  if(snapshot!==null)throw Error('Saved native traffic requires its complete original City owners');
  // Region selection starts with an unbound City. Legacy saves may also lack
  // source inventories or controls. Neither is a fresh-engine initialization.
  return null;
 }
 const saved=snapshot===null?null:jsonSnapshot(snapshot);
 const runtime=factory({city,state,snapshot:saved});
 if(!(runtime instanceof NativeCityTraffic)||runtime.city!==city||runtime.attached)
  throw Error('Native traffic factory must prepare an unattached runtime for the actual City');
 const expected=ownership(state),actual=runtime.ownership;
 if(Object.keys(expected).some(key=>expected[key]!==actual[key]))
  throw Error('Prepared traffic runtime must own the validated next City state');
 return runtime;
}
