// Explicit corner topology for zoning. Geometry/parcel creation must supply
// these identities; proximity, a world grid and building footprints cannot.
// This implements ordered, nonbranching frontage aggregation only, not the
// complete native MetaLot tool, curve subdivision or growth handler.
const resource=id=>typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)&&id!=='ffffffffffffffff';
export function zoneFrontageChains(lots){
 if(!Array.isArray(lots)||lots.length>5000)throw Error('Invalid frontage lot collection');
 const ids=new Set(),buckets=new Map();
 for(const lot of lots){
  if(!resource(lot?.id)||!resource(lot.cornerA)||!resource(lot.cornerB)||!resource(lot.zone)||lot.zone==='0000000000000000'||lot.cornerA===lot.cornerB||!Number.isInteger(lot.road)||lot.road<0||lot.road>0x7fffffff||ids.has(lot.id))throw Error('Invalid explicit zoning lot identity');
  ids.add(lot.id);const key=lot.road+':'+lot.zone,bucket=buckets.get(key)??{road:lot.road,zone:lot.zone,lots:[],out:new Map(),incoming:new Map()};
  if(bucket.out.has(lot.cornerA)||bucket.incoming.has(lot.cornerB))throw Error('Ambiguous frontage branch requires native corner resolution');
  bucket.lots.push(lot);bucket.out.set(lot.cornerA,lot);bucket.incoming.set(lot.cornerB,lot);buckets.set(key,bucket);
 }
 const result=[];
 for(const bucket of buckets.values()){
  const seen=new Set(),ordered=[...bucket.lots].sort((a,b)=>a.id.localeCompare(b.id));
  const walk=first=>{
   const lotIds=[],cornerIds=[first.cornerA];let lot=first;
   while(lot&&!seen.has(lot.id)){seen.add(lot.id);lotIds.push(lot.id);cornerIds.push(lot.cornerB);lot=bucket.out.get(lot.cornerB);}
   if(lot&&lot.id!==first.id)throw Error('Frontage chain enters an already grouped component');
   result.push({road:bucket.road,zone:bucket.zone,lotIds,cornerIds,closed:!!lot});
  };
  for(const lot of ordered)if(!bucket.incoming.has(lot.cornerA))walk(lot);
  // Remaining components are closed chains. Canonical lot order gives a
  // reproducible start without changing their supplied orientation.
  for(const lot of ordered)if(!seen.has(lot.id))walk(lot);
 }
 return result.sort((a,b)=>a.road-b.road||a.zone.localeCompare(b.zone)||a.lotIds[0].localeCompare(b.lotIds[0]));
}
