// Current browser simulation values presented through the installed SCRUI
// rollovers. These fields do not claim the original adviser/query simulation.
import {residentialRoles} from './simulation.js';
import {roadProfile} from './road-surfaces.js';
import {laneTable} from './road-network.js';

export function buildingInspectionState(city,lot,editable){
 const asset=city.asset(lot),canToggle=city.canToggle(lot),open=city.unitIsOpen(lot);
 return {id:lot.id,asset:lot.asset,
  title:({r:'Residential building',c:'Commercial building',i:'Industrial building'})[lot.category]??asset.displayName??asset.name,
  description:!lot.grown?'Zoned land. Waiting for development.':`${canToggle&&!open?'Shut down · ':''}${lot.connected?'Road connected':'No regional road connection'} · ${lot.powered?'Power supplied':'No power'} · ${lot.watered?'Water supplied':'No water'}`,
  hint:lot.category==='r'?`${Math.floor((asset.props['0a7917cb']||0)*lot.occupancy)} / ${asset.props['0a7917cb']||0} residents · Worker capacity ${residentialRoles(asset).workers}`:`${Math.floor(city.jobSlots(lot).open)} open / ${Math.floor(city.jobSlots(lot).capacity)} estimated job slots · ${(asset.displayName||asset.name).replaceAll('_',' ')}`,
  density:['r','c','i'].includes(lot.category)?city.densityStatus(lot):undefined,
  canToggle,open,editable:!!editable,
  maintenance:canToggle&&city.maintenancePolicy===1?city.maintenanceCost(lot):undefined};
}

export function roadInspectionState(city,road,editable){
 const profile=roadProfile(city.roadTypes,road),lanes=laneTable(city.trafficRules,road),actions={};
 for(const direction of ['upgrade','downgrade']){
  const plan=city.roadChangePlan(road.id,direction);
  actions[direction]={enabled:!!editable&&plan.ok,label:plan.message};
 }
 return {id:road.id,title:profile?.name||'City road',
  description:`${lanes?.lanesPerDirection??1} car lane${lanes?.lanesPerDirection===1?'':'s'} each way · ${city.roadWidth(road)} m wide`,
  hint:city.connectedRoads().has(road.id)?'Connected to the regional entrance':'No regional road connection',
  editable:!!editable,actions};
}
