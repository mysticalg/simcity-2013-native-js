// Separate parcel authorization and placed-lot references, following the
// native corner/lot/parcel distinction. This is a browser state container,
// not the game's binary save format or a geometry/placement validator.
const handle=id=>typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&id!=='ffffffffffffffff';
const mask=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const zoneState=(zone,bits)=>(zone===null?bits===0:handle(zone)&&zone!=='0000000000000000'&&bits>0)&&mask(bits);
export class ZoningParcels{
 #cells=new Map();#lots;#dirty=new Set();#revision;
 constructor(snapshot){
  if(snapshot?.format!==1||!Array.isArray(snapshot.lotIds)||snapshot.lotIds.length>5000||snapshot.lotIds.some(id=>!handle(id))||new Set(snapshot.lotIds).size!==snapshot.lotIds.length||!Array.isArray(snapshot.cells)||snapshot.cells.length>100000)throw Error('Invalid zoning parcel snapshot');
  this.#lots=new Set(snapshot.lotIds);
  for(const cell of snapshot.cells){
   if(!handle(cell?.id)||!this.#lots.has(cell.lot)||!zoneState(cell.zone,cell.categoryMask)||(cell.placedLot!==null&&!handle(cell.placedLot))||this.#cells.has(cell.id))throw Error('Invalid zoning parcel record');
   this.#cells.set(cell.id,Object.freeze({id:cell.id,lot:cell.lot,zone:cell.zone,categoryMask:cell.categoryMask,placedLot:cell.placedLot}));
  }
  const dirty=snapshot.dirtyLots??[],revision=snapshot.revision??0;
  if(!Array.isArray(dirty)||dirty.some(id=>!this.#lots.has(id))||new Set(dirty).size!==dirty.length||!Number.isSafeInteger(revision)||revision<0)throw Error('Invalid pending zoning state');
  this.#dirty=new Set(dirty);this.#revision=revision;
 }
 get revision(){return this.#revision;}
 #selection(ids){
  if(!Array.isArray(ids)||ids.length>100000||new Set(ids).size!==ids.length)throw Error('Invalid explicit parcel selection');
  return ids.map(id=>{const cell=this.#cells.get(id);if(!cell)throw Error('Unknown zoning parcel');return cell;});
 }
 #commit(rows){
  if(!rows.length)return 0;
  if(this.#revision===Number.MAX_SAFE_INTEGER)throw Error('Zoning revision overflow');
  for(const row of rows){this.#cells.set(row.id,Object.freeze(row));this.#dirty.add(row.lot);}
  this.#revision++;return rows.length;
 }
 paint(ids,zone,categoryMask){
  if(!zoneState(zone,categoryMask))throw Error('Invalid explicit zoning authorization');
  const changed=this.#selection(ids).filter(c=>c.zone!==zone||c.categoryMask!==categoryMask);
  // Rezone/unzone of occupied parcels needs the actual lifecycle dispatcher.
  // Merely clearing a reference would bypass native building removal.
  if(changed.some(c=>c.placedLot!==null))throw Error('Occupied parcel rezoning requires native lifecycle completion');
  return this.#commit(changed.map(c=>({...c,zone,categoryMask})));
 }
 recordPlacement(ids,placedLot,requiredMask){
  if(!handle(placedLot)||!mask(requiredMask)||!requiredMask)throw Error('Invalid placed-lot identity or mask');
  const cells=this.#selection(ids);
  if(new Set(cells.map(c=>c.zone)).size>1||cells.some(c=>c.zone===null||!(c.categoryMask&requiredMask)||(c.placedLot!==null&&c.placedLot!==placedLot)))throw Error('Incompatible or occupied zoning parcel');
  // Caller must already have validated native geometry, candidate and creation.
  // Recording it does not create a building or grant placement permission.
  return this.#commit(cells.filter(c=>c.placedLot!==placedLot).map(c=>({...c,placedLot})));
 }
 recordRemoval(placedLot){
  if(!handle(placedLot))throw Error('Invalid removed-lot identity');
  // Called after lifecycle completion, not an implementation of destruction.
  return this.#commit([...this.#cells.values()].filter(c=>c.placedLot===placedLot).map(c=>({...c,placedLot:null})));
 }
 pendingLots(limit){
  if(!Number.isInteger(limit)||limit<1||limit>5000)throw Error('Invalid zoning queue limit');
  return {revision:this.#revision,lots:[...this.#dirty].slice(0,limit)};
 }
 completeDirtyLots(batch){
  if(batch?.revision!==this.#revision)throw Error('Stale zoning work must be checked again');
  if(!Array.isArray(batch.lots)||new Set(batch.lots).size!==batch.lots.length||batch.lots.some(id=>!this.#dirty.has(id)))throw Error('Invalid zoning work acknowledgement');
  for(const id of batch.lots)this.#dirty.delete(id);
 }
 snapshot(){return {format:1,lotIds:[...this.#lots],cells:[...this.#cells.values()].map(c=>({...c})),dirtyLots:[...this.#dirty],revision:this.#revision};}
}
