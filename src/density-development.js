import {containsLot,lotsOverlap}from './lot-footprint.js';
import {nextDensityVariants} from './building-variety.js';

// Browser development adapter over recovered stages. Native token production,
// demand, native parcel design and stochastic scheduling remain incomplete.
export const DENSITY_WAIT={1:120,2:240};
export const densityOf=asset=>asset?.density??1;
const ROAD_DENSITY=new Map([[0x13e5fc33,1],[0x22a85851,2],[0xf8900236,3],[0xe5ce83a6,2],[0x82e62ca6,3],[0x6fb8287e,3],[0x173e62c1,3],[0x6f3f4505,3],[0x61dc7636,3],[0x0984f4ed,1],[0xf6f599e2,1]]);
// Recovered road identities, independent of lane count or editable menu labels.
export function roadDensity(city,near){return near?(ROAD_DENSITY.get(near.road.sourceEntry??0x13e5fc33)??0):0;}
export function densityDevelopmentPlan(city,lot,near){
 const current=city.asset(lot),density=densityOf(current),limit=roadDensity(city,near),blocked=reason=>({ok:false,reason,density,limit});
 if(density>=3)return blocked('Maximum density');
 if(!near||!city.connectedRoads().has(near.road.id))return blocked('Connect to the regional entrance');
 if(limit<=density)return blocked('Upgrade the adjoining road');
 const candidates=city.varietyPolicy===1?nextDensityVariants(city.catalog,current,lot.id):city.catalog.filter(a=>a.category===lot.category&&a.density===density+1&&a.addedBy!=='rci-variety');
 if(!candidates.length)return blocked('The next original density stage is unavailable');
 const oldSize=current.size,c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0),dx=lot.x-near.point.x,dy=lot.y-near.point.y;
 const away=(-s*dx+c*dy)>=0?1:-1;
 for(const asset of candidates)for(const side of [1,-1]){
  const [width,depth]=asset.size,angle=lot.angle||0,x=lot.x+c*(width-oldSize[0])/2*side-s*away*(depth-oldSize[1])/2,y=lot.y+s*(width-oldSize[0])/2*side+c*away*(depth-oldSize[1])/2;
  const target={...lot,asset:asset.id,x,y,w:Math.abs(c)*width+Math.abs(s)*depth,h:Math.abs(s)*width+Math.abs(c)*depth};
  // Saved w/h are world bounds. Reject distant lots before asset lookup and
  // oriented footprint tests; this preserves the exact overlap predicate.
  const overlaps=city.lots.filter(other=>Math.abs(other.x-target.x)<(other.w+target.w)/2&&Math.abs(other.y-target.y)<(other.h+target.h)/2&&lotsOverlap(other,city.asset(other).size,target,asset.size));
  // Consolidation may consume only fully contained lots of the same zone.
  if(!overlaps.includes(lot)||overlaps.some(other=>other.category!==lot.category||densityOf(city.asset(other))>density||!contained(other,city.asset(other).size,target,asset.size)))continue;
  if(city.canPlace(target,{clearedLots:overlaps}))continue;
  const retirement=city.preflightLotRetirement?.(overlaps);if(retirement&&!retirement.ok)return blocked(retirement.message);
  return{ok:true,density,limit,target,consumed:overlaps.filter(other=>other!==lot)};
 }
 return blocked('Leave more clear land and frontage for a larger building');
}
function contained(lot,size,target,targetSize){const c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0);return[-1,1].every(a=>[-1,1].every(b=>containsLot({x:lot.x+c*size[0]/2*a-s*size[1]/2*b,y:lot.y+s*size[0]/2*a+c*size[1]/2*b},target,targetSize)));}
export function cachedDensityDevelopmentPlan(city,lot,near){
 const geometry=[lot.asset,lot.x,lot.y,lot.w,lot.h,lot.angle??0,near?.road?.id,near?.point?.x,near?.point?.y].join(':');
 let cached=city.densityPlanCache.get(lot);
 if(!cached||cached.revision!==city.revision||cached.geometry!==geometry){cached={revision:city.revision,geometry,plan:densityDevelopmentPlan(city,lot,near)};city.densityPlanCache.set(lot,cached);}
 return cached.plan;
}
export function advanceDensity(city,lot,near,good){
 const density=densityOf(city.asset(lot)),wait=DENSITY_WAIT[density];if(!wait)return [];
 const progress=Number.isFinite(lot.growthProgress)?lot.growthProgress:0;lot.growthProgress=Math.max(0,Math.min(wait,progress+(good&&lot.occupancy>=.9?1:-1)));
 if(lot.growthProgress<wait)return [];
 const plan=cachedDensityDevelopmentPlan(city,lot,near);if(!plan.ok)return [];
 const retirement=city.preflightLotRetirement?.([lot,...plan.consumed]);if(retirement&&!retirement.ok)return [];
 const{target,consumed}=plan;Object.assign(lot,target,{age:0,occupancy:.34,grown:true,abandoned:false,growthProgress:0});
 const removed=new Set(consumed);if(removed.size)city.lots=city.lots.filter(other=>!removed.has(other));city.revision++;city.message(`${{r:'Residential',c:'Commercial',i:'Industrial'}[lot.category]} developed to ${density+1===2?'medium':'high'} density.`);return consumed;
}
