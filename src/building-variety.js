// Source cohort/density bounds for the existing browser growth adapter.
// Wealth demand and native stochastic selection are not synthesized here.
export const buildingCohort=asset=>asset?.wealth??1;
export function initialZoneVariants(catalog,category){
 const seen=new Set();return catalog.filter(asset=>{
  if(asset.category!==category||(asset.density??1)!==1||buildingCohort(asset)!==1)return false;
  const key=asset.model+'|'+asset.size.join(',');if(seen.has(key))return false;seen.add(key);return true;
 });
}
export function nextDensityVariants(catalog,current,identity){
 const rows=catalog.filter(a=>a.category===current.category&&a.density===(current.density??1)+1&&buildingCohort(a)===buildingCohort(current));
 if(!rows.length)return rows;
 // Deterministic browser presentation across save/replay; not native RNG.
 const offset=Math.abs(Number.isSafeInteger(identity)?identity:0)%rows.length;
 return [...rows.slice(offset),...rows.slice(0,offset)];
}
