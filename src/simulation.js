import {nativeFreeformFit} from './road-freeform-fit.js';
import {NativeHiddenUnits} from './native-hidden-units.js';
import {nativeCircleArcRequests} from './road-circle-requests.js';
import {nativeQuarterEllipseSamples} from './road-quarter-ellipse.js';
import {areaZonePlan} from './area-zoning.js';
import {nativeCircularRoadArc,nativeCircularRoadSamples} from './road-circular-arc.js';
import {nativeRectangleRoadLines} from './road-drawing-shapes.js';
import {roadDefaultBasis,roadAnglePeriod} from './native-runtime-constants.js';
import {initialZoneVariants} from './building-variety.js';
import {resolveAuthoredRoadCurve} from './terrain.js';
import {knownSinkFlags} from "./sink-admission.js";
import {utilityMaintenanceTotal} from "./utility-maintenance.js";
import {advanceDensity,cachedDensityDevelopmentPlan,densityOf,DENSITY_WAIT,roadDensity} from "./density-development.js";
import {constructionFrame,snapInFrame} from "./construction-grid.js";
import {initializeUnitControls,validateUnitControls,toggleUnitControls,controlsAreOpen} from "./unit-controls.js";
import { initialCityMinute } from "./sim-clock.js";
import { buildRoadNetwork } from "./road-network.js";
import { roadWidth, STREET_ENTRY, BUILDABLE_ROADS } from "./road-surfaces.js";
import { initialBudgetCash } from "./bin-rules.js";
import { stageConstruction,settleCityBudget,cityBudgetGroup } from "./budget.js";
import {containsLot,lotsOverlap} from "./lot-footprint.js";
import {NativeCityUnits} from './native-city-units.js';
import {NativeCityGlobals} from './native-city-globals.js';
import {NativeCityMaps} from './native-city-maps.js';
import {prepareNativeCityTraffic} from './native-city-traffic.js';
export const CITY_HALF = 1024;
export const snap = (n, step = 8) => Math.round(n / step) * step;
export function nearestOnRoad(p, roads) {
  let best = null;
  for (const road of roads) {
    const dx = road.b.x - road.a.x,
      dy = road.b.y - road.a.y,
      l2 = dx * dx + dy * dy,
      t = Math.max(
        0,
        Math.min(1, ((p.x - road.a.x) * dx + (p.y - road.a.y) * dy) / l2),
      );
    if (!l2) continue;
    const q = { x: road.a.x + t * dx, y: road.a.y + t * dy },
      distance = Math.hypot(p.x - q.x, p.y - q.y);
    if (!best || distance < best.distance)
      best = { road, point: q, distance, t, angle: Math.atan2(dy, dx) };
  }
  return best;
}
// Construction assistance over the actual recovered road footprint. The
// tolerance/grid are reconstruction choices, not a claim of native snapping.
export function roadEndpoints(a, b, roads, catalog) {
  if (![a?.x,a?.y,b?.x,b?.y].every(Number.isFinite)) return null;
  const resolve = point => {
    let best = null;
    for (const road of roads) {
      const near = nearestOnRoad(point,[road]);
      if (near && near.distance <= roadWidth(catalog,road)/2+8 &&
          (!best || near.distance < best.distance)) best = near;
    }
    return best ? {...best.point} : {x:snap(point.x),y:snap(point.y)};
  };
  return {a:resolve(a),b:resolve(b)};
}
export const getProp = (asset, key, fallback = 0) =>
  Number(asset?.props[key] ?? fallback);
export const residentialRoles = (asset) => ({
  population: getProp(asset, "0a7917cb"),
  workers: getProp(asset, "0e33502e"),
  shoppers: getProp(asset, "0e335022"),
  children: getProp(asset, "0a7917cc"),
});
export class City {
  constructor(catalog, economyRules, site = {}) {
    if (!economyRules?.debit || !economyRules?.credit)
      throw Error("Original budget rules are required.");
    this.economyRules = economyRules;
    this.unitControlRules = site.unitControls;
    this.nativeUnitDefinitions=site.nativeUnitDefinitions;
    this.nativeUnits=this.nativeUnitDefinitions?new NativeCityUnits(this.nativeUnitDefinitions.secondary,this.nativeUnitDefinitions.resources):null;
    if(this.nativeUnits&&site.nativeGlobalFresh!==false)this.nativeUnits.initializeFreshPool();
    this.nativeRegionalDefinitions=site.nativeRegionalDefinitions;
    this.nativeHidden=null;
    if(this.nativeRegionalDefinitions&&this.nativeUnits?.pool&&site.nativeGlobalFresh!==false&&site.nativeGlobalBootstrap){
      this.nativeHidden=new NativeHiddenUnits(this.nativeRegionalDefinitions,this.nativeUnits.pool,site.nativeGlobalBootstrap.key,site.clock).initializeBootstrap();
    }
    this.nativeGlobalDefinitions=site.nativeGlobalDefinitions;
    this.nativeGlobalBootstrap=site.nativeGlobalBootstrap;
    this.nativeGlobals=site.nativeGlobalFresh!==false&&this.nativeGlobalDefinitions&&this.nativeGlobalBootstrap?new NativeCityGlobals(this.nativeGlobalDefinitions,this.nativeGlobalBootstrap):null;
    this.nativeMapDefinitions=site.nativeMapDefinitions;this.nativeMapBootstrap=site.nativeMapBootstrap;
    this.nativeMaps=site.nativeGlobalFresh!==false&&this.nativeMapDefinitions&&this.nativeMapBootstrap?new NativeCityMaps(this.nativeMapDefinitions,this.nativeMapBootstrap.key,this.nativeMapBootstrap.fields):null;
    this.beforeNativeUnitRetire=site.beforeNativeUnitRetire;
    this.nativeTrafficFactory=site.nativeTrafficFactory;
    this.nativeTraffic=null;
    // Browser projection revision, distinct from the original graph clocks.
    this.nativeRoadRevision=0;
    this.catalog = catalog;
    this.assetsById = new Map(catalog.map(asset=>[asset.id,asset]));
    this.maintenancePolicy=0;this.developmentPolicy=0;this.varietyPolicy=0;this.densityPlanCache=new WeakMap();this.roadAccessCache=new WeakMap();
    this.assemblyCache = new Map();
    this.terrain = site.terrain;
    this.authoredRoadCurves=site.authoredRoadCurves;
    this.roadTypes = site.roadTypes;
    this.trafficRules = site.trafficRules;
    this.drawingRules = site.drawingRules;
    this.clock = site.clock;
    this.minute = site.clock ? initialCityMinute(site.clock, site.initialTicks ?? 0) : 480;
    this.cash = initialBudgetCash(economyRules);
    this.tax = 9;
    this.speed = 1;
    this.nextId = 1;
    this.roads = [
      { id: 0, a: { x: 0, y: -1024 }, b: { x: 0, y: -128 }, gateway: true },
    ];
    if (site.roads?.length) {
      this.roads = structuredClone(site.roads);
      this.nextId = Math.max(...this.roads.map((r) => r.id)) + 1;
    }
    this.lots = [];
    this.events = [];
    this.stats = {
      population: 0,
      jobs: 0,
      jobCapacity: 0,
      income: 0,
      expenses: 0,
      power: 0,
      water: 0,
      powerNeed: 0,
      waterNeed: 0,
      happiness: 50,
    };
    this.revision = 0;
    this.recompute();
    prepareNativeCityTraffic(this,this.nativeTrafficFactory,this)?.attach();
  }
  assets(category) {
    return this.catalog.filter((a) => a.category === category);
  }
  asset(lot) {
    return this.assetsById.get(lot.asset);
  }
  lotAt(point){return this.lots.find(lot=>containsLot(point,lot,this.asset(lot)?.size));}
  roadAt(point,tolerance=0){
    if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return null;
    let best=null;
    for(const road of this.roads){
      const dx=road.b.x-road.a.x,dy=road.b.y-road.a.y,length=Math.hypot(dx,dy);if(!length)continue;
      const along=((point.x-road.a.x)*dx+(point.y-road.a.y)*dy)/length;
      if(along < -tolerance||along > length+tolerance)continue;
      const near=nearestOnRoad(point,[road]);
      if(near.distance<=this.roadWidth(road)/2+tolerance&&(!best||near.distance<best.distance))best=near;
    }
    return best;
  }
  assembly(asset) {
    if(this.assemblyCache.has(asset.id))return this.assemblyCache.get(asset.id);
    const result=[];
    const visit=(item,seen)=>{
      if(!item||seen.has(item.id)||seen.size>8)throw Error('Missing or cyclic original building attachment');
      result.push(item);const next=new Set(seen).add(item.id);
      for(const id of item.attachments??[])visit(this.catalog.find(a=>a.id===id),next);
    };
    visit(asset,new Set());this.assemblyCache.set(asset.id,result);return result;
  }
  constructionUnits(asset){
    if(asset.unitId==='b5923139')return [asset,this.assets('turbine')[0]];
    if(['power','water','civic'].includes(asset.category))return this.assembly(asset);
    return [];
  }
  constructionCost(asset){return this.constructionUnits(asset).reduce((sum,unit)=>sum+getProp(unit,'0a8a41da'),0);}
  roadWidth(road) {
    return roadWidth(this.roadTypes, road);
  }
  authoredRoadCurve(road){return this.authoredRoadCurves?resolveAuthoredRoadCurve(this.authoredRoadCurves,road):null;}
  roadEndpoints(a,b) {
    return roadEndpoints(a,b,this.roads,this.roadTypes);
  }
  roadClearance(lot, road) {
    const size = this.asset(lot)?.size || [lot.w, lot.h];
    const angle =
      (lot.angle || 0) - Math.atan2(road.b.y - road.a.y, road.b.x - road.a.x);
    return (
      (Math.abs(Math.sin(angle)) * size[0]) / 2 +
      (Math.abs(Math.cos(angle)) * size[1]) / 2 +
      this.roadWidth(road) / 2 +
      1
    );
  }
  message(text) {
    this.events.unshift({ minute: this.minute, text });
    this.events.length = Math.min(this.events.length, 16);
  }
  roadPlan(a, b, sourceEntry,autoDemolish=false,preserveEndpoints=false) {
    if (sourceEntry !== undefined &&
        (!Number.isInteger(sourceEntry) || !BUILDABLE_ROADS.some(r => r.entry === sourceEntry) ||
         !this.roadTypes?.paths[sourceEntry.toString(16)]?.surfaceWidth ||
         !Number.isFinite(this.trafficRules?.paths[sourceEntry.toString(16)]?.unitCost)))
      return { ok: false, message: "Unsupported road type." };
    sourceEntry ??= STREET_ENTRY;
    const width = this.roadWidth({ sourceEntry });
    if (this.roads.length >= 5000)
      return {
        ok: false,
        message: "This development city has reached its road limit.",
      };
    const endpoints=preserveEndpoints&&[a?.x,a?.y,b?.x,b?.y].every(Number.isFinite)?{a:{x:a.x,y:a.y},b:{x:b.x,y:b.y}}:this.roadEndpoints(a,b);
    if (!endpoints) return {ok:false,message:"Choose two valid road endpoints."};
    ({a,b}=endpoints);
    if(this.roads.some(road=>nearestOnRoad(a,[road])?.distance<1e-6&&nearestOnRoad(b,[road])?.distance<1e-6))
      return {ok:false,message:"That stretch already has a road."};
    const length = Math.hypot(a.x - b.x, a.y - b.y);
    if (length < (preserveEndpoints ? .2 : 8)) return { ok: false, message: "Drag to draw a road." };
    if (this.terrain) {
      const count = Math.ceil(length / 8);
      for (let i = 0; i <= count; i++)
        if (
          !this.terrain.dryFootprint(
            a.x + ((b.x - a.x) * i) / count,
            a.y + ((b.y - a.y) * i) / count,
            width,
            width,
          )
        )
          return {
            ok: false,
            message:
              "This road crosses water. Bridges are not yet implemented.",
          };
    }
    if (
      [a, b].some((p) => Math.abs(p.x) > CITY_HALF || Math.abs(p.y) > CITY_HALF)
    )
      return { ok: false, message: "Outside the city boundary." };
    const cost = Math.ceil(
      length *
        (this.trafficRules?.paths[sourceEntry.toString(16)]?.unitCost ?? 4),
    );
    if (this.cash < cost)
      return { ok: false, message: "Not enough simoleons." };
    const clearedLots=this.lots.filter(lot=>this.roadOverlapsLot({a,b,sourceEntry},lot));
    if(clearedLots.length&&!autoDemolish)return {ok:false,message:'Bulldoze the lot before laying a road here.'};
    const retirement=this.preflightLotRetirement(clearedLots);if(!retirement.ok)return {ok:false,message:retirement.message};
    return {ok:true,a,b,sourceEntry,cost,clearedLots,clearedRoads:[],message:`Road · §${cost.toLocaleString()}${this.clearanceMessage(clearedLots,[])}`};
  }
  clearanceMessage(lots,roads){return lots.length||roads.length?` · Clears ${lots.length} lot${lots.length===1?'':'s'} and ${roads.length} road segment${roads.length===1?'':'s'} · no refund`:'';}
  preflightLotRetirement(lots){
    if(!lots.length||typeof this.nativeTraffic?.preflightLotRetirement!=='function')return{ok:true};
    return this.nativeTraffic.preflightLotRetirement(lots.map(lot=>lot.id));
  }
  roadOverlapsLot(road,lot){
    const length=Math.hypot(road.b.x-road.a.x,road.b.y-road.a.y);
    return !!length&&lotsOverlap(lot,this.asset(lot)?.size,{x:(road.a.x+road.b.x)/2,y:(road.a.y+road.b.y)/2,angle:Math.atan2(road.b.y-road.a.y,road.b.x-road.a.x)},[length,this.roadWidth(road)],-.5);
  }
  road(a,b,sourceEntry,autoDemolish=false){
    const plan=this.roadPlan(a,b,sourceEntry,autoDemolish);if(!plan.ok)return {ok:false,message:plan.message};
    ({a,b,sourceEntry}=plan);const {cost}=plan;
    if(plan.clearedLots.length){const cleared=new Set(plan.clearedLots);this.lots=this.lots.filter(lot=>!cleared.has(lot));}
    this.cash -= cost;
    this.roads.push({ id: this.nextId++, a, b, sourceEntry });
    this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;
    this.revision++;
    this.recompute();
    return { ok: true, message: `Road built · §${cost.toLocaleString()}${this.clearanceMessage(plan.clearedLots,[])}` };
  }
  roadArcPlan(a,handle,b,sourceEntry,autoDemolish=false){
    const blocked=(message,points=[])=>({ok:false,message,points});
    if(![a,handle,b].every(p=>[p?.x,p?.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=CITY_HALF)))return blocked('Choose three valid road anchors inside the city.');
    const endpoints=this.roadEndpoints(a,b);if(!endpoints)return blocked('Choose valid road endpoints.');
    const height=p=>this.terrain?.height(p.x,p.y)??0,
      start=[endpoints.a.x,endpoints.a.y,height(endpoints.a)],end=[endpoints.b.x,endpoints.b.y,height(endpoints.b)],
      tangent=[handle.x-start[0],handle.y-start[1],0];
    let request,points;
    try{
      request=nativeCircularRoadArc(start,tangent,end,roadAnglePeriod);
      if(!request)return blocked('Move the endpoint off the starting direction to form an arc.');
      points=nativeCircularRoadSamples(request,p=>[p[0],p[1],height({x:p[0],y:p[1]})]).map(p=>({x:p[0],y:p[1]}));
    }catch{return blocked('This arc is outside the supported road geometry range.');}
    if(points.length<2||points.length>512||this.roads.length+points.length-1>5000)return blocked('This arc exceeds the city road limit.',points);
    const cleared=new Set();let length=0;
    for(let i=1;i<points.length;i++){
      const plan=this.roadPlan(points[i-1],points[i],sourceEntry,autoDemolish,true);
      if(!plan.ok)return blocked(plan.message,points);
      for(const lot of plan.clearedLots)cleared.add(lot);
      length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
    }
    const cost=Math.ceil(length*(this.trafficRules?.paths[(sourceEntry??STREET_ENTRY).toString(16)]?.unitCost??4));
    if(!Number.isSafeInteger(cost)||cost>this.cash)return blocked('Not enough simoleons for the whole arc.',points);
    const clearedLots=[...cleared];
    return {ok:true,points,sourceEntry:sourceEntry??STREET_ENTRY,cost,clearedLots,clearedRoads:[],message:`Curved road · §${cost.toLocaleString()}${this.clearanceMessage(clearedLots,[])}`};
  }
  roadArc(a,handle,b,sourceEntry,autoDemolish=false){
    const plan=this.roadArcPlan(a,handle,b,sourceEntry,autoDemolish);if(!plan.ok)return {ok:false,message:plan.message};
    const cleared=new Set(plan.clearedLots);this.lots=this.lots.filter(lot=>!cleared.has(lot));this.cash-=plan.cost;
    for(let i=1;i<plan.points.length;i++)this.roads.push({id:this.nextId++,a:plan.points[i-1],b:plan.points[i],sourceEntry:plan.sourceEntry,curveSample:true});
    this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;
    this.revision++;this.recompute();return {ok:true,message:`Curved road built · §${plan.cost.toLocaleString()}${this.clearanceMessage(plan.clearedLots,[])}`};
  }
  roadFreeformPlan(anchors,sourceEntry,autoDemolish=false){
    const blocked=(message,points=[])=>({ok:false,message,points});
    if(!Array.isArray(anchors)||anchors.length<2||anchors.length>1024||anchors.some(p=>![p?.x,p?.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=CITY_HALF)))return blocked('Draw a winding road inside the city boundary (at most 1,024 anchors).');
    sourceEntry??=STREET_ENTRY;
    const settings=this.drawingRules?.paths[sourceEntry.toString(16).padStart(8,'0')]?.freeform;
    if(!settings)return blocked('Original freeform settings are unavailable.');
    const endpoints=this.roadEndpoints(anchors[0],anchors.at(-1)),input=anchors.map(p=>({...p}));
    input[0]=endpoints.a;input[input.length-1]=endpoints.b;
    let points;
    try{points=nativeFreeformFit(input.map(p=>[p.x,p.y,this.terrain?.height(p.x,p.y)??0]),settings).points.map(p=>({x:p[0],y:p[1]}));}
    catch{return blocked('This winding road exceeds the supported geometry range.');}
    if(points.length<2||points.length>512||this.roads.length+points.length-1>5000)return blocked('This winding road exceeds the city road limit.',points);
    const cleared=new Set();let length=0;
    for(let i=1;i<points.length;i++){
      const plan=this.roadPlan(points[i-1],points[i],sourceEntry,autoDemolish,true);
      if(!plan.ok)return blocked(plan.message,points);
      for(const lot of plan.clearedLots)cleared.add(lot);length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
    }
    const cost=Math.ceil(length*this.trafficRules.paths[sourceEntry.toString(16)].unitCost);
    if(!Number.isSafeInteger(cost)||cost>this.cash)return blocked('Not enough simoleons for the whole winding road.',points);
    const clearedLots=[...cleared];return {ok:true,points,sourceEntry,cost,clearedLots,clearedRoads:[],message:`Winding road · §${cost.toLocaleString()}${this.clearanceMessage(clearedLots,[])}`};
  }
  roadFreeform(anchors,sourceEntry,autoDemolish=false){
    const plan=this.roadFreeformPlan(anchors,sourceEntry,autoDemolish);if(!plan.ok)return {ok:false,message:plan.message};
    const cleared=new Set(plan.clearedLots);this.lots=this.lots.filter(lot=>!cleared.has(lot));this.cash-=plan.cost;
    for(let i=1;i<plan.points.length;i++)this.roads.push({id:this.nextId++,a:plan.points[i-1],b:plan.points[i],sourceEntry:plan.sourceEntry,curveSample:true});
    this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;
    this.revision++;this.recompute();return {ok:true,message:`Winding road built · §${plan.cost.toLocaleString()}${this.clearanceMessage(plan.clearedLots,[])}`};
  }
  roadCirclePlan(a,b,sourceEntry,autoDemolish=false,constrain=true,drawingPolicy=0){
    const blocked=(message,points=[])=>({ok:false,message,points});
    if(![0,1].includes(drawingPolicy)||typeof constrain!=='boolean'||![a,b].every(p=>[p?.x,p?.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=CITY_HALF)))return blocked('Choose valid loop anchors inside the city.');
    sourceEntry??=STREET_ENTRY;
    const definition=this.trafficRules?.paths[sourceEntry.toString(16).padStart(8,'0')],width=definition?.definitionWidth;
    if(!Number.isFinite(width)||width<=0)return blocked('Original road width is unavailable.');
    const limits=drawingPolicy===1?this.drawingRules?.paths[sourceEntry.toString(16).padStart(8,'0')]?.circle:{minimumExtent:.5,minimumAspectRatio:Math.fround(.15)};
    if(!limits)return blocked('Original loop settings are unavailable.');
    const endpoints=this.roadEndpoints(a,b);if(!endpoints)return blocked('Choose valid loop anchors.');
    const near=nearestOnRoad(endpoints.a,this.roads),basis=near&&near.distance<=this.roadWidth(near.road)/2?[near.road.b.x-near.road.a.x,near.road.b.y-near.road.a.y,0]:roadDefaultBasis;
    const project=p=>[p[0],p[1],this.terrain?.height(p[0],p[1])??0],start=project([endpoints.a.x,endpoints.a.y]),end=project([endpoints.b.x,endpoints.b.y]);
    let points=[];
    try{
      // Old pending commands retain the 007d0820 defaults. New commands use
      // the selected menu's inherited limits, without changing old saves.
      // Quadrants derive from the captured full-turn Float; protected quarter/
      // half constants have not been independently captured yet.
      const request=nativeCircleArcRequests(start,end,{basis:[...basis],normalizationEpsilon:Math.fround(1e-8),...limits,radiusPadding:Math.fround(width*.5),constrain,valid:true,reasonCode:0},xy=>project(xy));
      if(!request.valid||request.arcs.length!==4)return blocked('Drag a loop wider than the selected road.');
      const angles={quarter:Math.fround(roadAnglePeriod/4),half:Math.fround(roadAnglePeriod/2)};
      for(const arc of request.arcs){const sampled=nativeQuarterEllipseSamples(arc.start,arc.tangent,arc.end,angles,project);if(sampled.length<2)return blocked('This loop cannot form four valid arcs.');points.push(...(points.length?sampled.slice(1):sampled));}
    }catch{return blocked('This loop exceeds the supported geometry range.');}
    if(points.length>512||this.roads.length+points.length-1>5000)return blocked('This loop exceeds the city road limit.',points.map(p=>({x:p[0],y:p[1]})));
    const cleared=new Set();let length=0;
    for(let i=1;i<points.length;i++){
      const p={x:points[i-1][0],y:points[i-1][1]},q={x:points[i][0],y:points[i][1]},plan=this.roadPlan(p,q,sourceEntry,autoDemolish,true);
      if(!plan.ok)return blocked(plan.message,points.map(p=>({x:p[0],y:p[1]})));
      for(const lot of plan.clearedLots)cleared.add(lot);length+=Math.hypot(q.x-p.x,q.y-p.y);
    }
    const cost=Math.ceil(length*definition.unitCost);points=points.map(p=>({x:p[0],y:p[1]}));
    if(!Number.isSafeInteger(cost)||cost>this.cash)return blocked('Not enough simoleons for the whole loop.',points);
    const clearedLots=[...cleared];return {ok:true,points,sourceEntry,cost,clearedLots,clearedRoads:[],message:`${constrain?'Circle':'Ellipse'} road · §${cost.toLocaleString()}${this.clearanceMessage(clearedLots,[])}`};
  }
  roadCircle(a,b,sourceEntry,autoDemolish=false,constrain=true,drawingPolicy=0){
    const plan=this.roadCirclePlan(a,b,sourceEntry,autoDemolish,constrain,drawingPolicy);if(!plan.ok)return {ok:false,message:plan.message};
    const cleared=new Set(plan.clearedLots);this.lots=this.lots.filter(lot=>!cleared.has(lot));this.cash-=plan.cost;
    for(let i=1;i<plan.points.length;i++)this.roads.push({id:this.nextId++,a:plan.points[i-1],b:plan.points[i],sourceEntry:plan.sourceEntry,curveSample:true});
    this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;
    this.revision++;this.recompute();return {ok:true,message:`${constrain?'Circle':'Ellipse'} road built · §${plan.cost.toLocaleString()}${this.clearanceMessage(plan.clearedLots,[])}`};
  }
  roadRectanglePlan(a,b,sourceEntry,autoDemolish=false,square=false){
    const blocked=(message,segments=[])=>({ok:false,message,segments});
    if(typeof square!=='boolean'||![a,b].every(p=>[p?.x,p?.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=CITY_HALF)))return blocked('Choose valid rectangle anchors inside the city.');
    sourceEntry??=STREET_ENTRY;
    const width=this.trafficRules?.paths[sourceEntry.toString(16)]?.definitionWidth;
    if(!Number.isFinite(width)||width<=0)return blocked('Original road width is unavailable.');
    const endpoints=this.roadEndpoints(a,b);if(!endpoints)return blocked('Choose valid road endpoints.');
    const near=nearestOnRoad(endpoints.a,this.roads);
    const basis=near&&near.distance<=this.roadWidth(near.road)/2?[near.road.b.x-near.road.a.x,near.road.b.y-near.road.a.y,0]:roadDefaultBasis;
    let segments;
    try{segments=nativeRectangleRoadLines([endpoints.a.x,endpoints.a.y],[endpoints.b.x,endpoints.b.y],{basis:[...basis],minimumExtent:Math.fround(width*.5),normalizationEpsilon:Math.fround(1e-8),constrain:square}).map(line=>({a:{x:line.from[0],y:line.from[1]},b:{x:line.to[0],y:line.to[1]}}));}
    catch{return blocked('This rectangle is outside the supported road geometry range.');}
    if(!segments.length)return blocked('Drag beyond half the selected road width.');
    if(this.roads.length+segments.length>5000)return blocked('This rectangle exceeds the city road limit.',segments);
    const cleared=new Set();let length=0;
    for(const segment of segments){const plan=this.roadPlan(segment.a,segment.b,sourceEntry,autoDemolish,true);if(!plan.ok)return blocked(plan.message,segments);for(const lot of plan.clearedLots)cleared.add(lot);length+=Math.hypot(segment.b.x-segment.a.x,segment.b.y-segment.a.y);}
    const cost=Math.ceil(length*this.trafficRules.paths[sourceEntry.toString(16)].unitCost);
    if(!Number.isSafeInteger(cost)||cost>this.cash)return blocked('Not enough simoleons for the whole rectangle.',segments);
    const clearedLots=[...cleared];return {ok:true,segments,sourceEntry,cost,clearedLots,clearedRoads:[],message:`${square?'Square':'Rectangle'} road · §${cost.toLocaleString()}${this.clearanceMessage(clearedLots,[])}`};
  }
  roadRectangle(a,b,sourceEntry,autoDemolish=false,square=false){
    const plan=this.roadRectanglePlan(a,b,sourceEntry,autoDemolish,square);if(!plan.ok)return {ok:false,message:plan.message};
    const cleared=new Set(plan.clearedLots);this.lots=this.lots.filter(lot=>!cleared.has(lot));this.cash-=plan.cost;
    for(const segment of plan.segments)this.roads.push({id:this.nextId++,...segment,sourceEntry:plan.sourceEntry});
    this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;
    this.revision++;this.recompute();return {ok:true,message:`${square?'Square':'Rectangle'} road built · §${plan.cost.toLocaleString()}${this.clearanceMessage(plan.clearedLots,[])}`};
  }
  roadChangePlan(id,direction='upgrade'){
    if(!['upgrade','downgrade'].includes(direction))return {ok:false,message:'Choose upgrade or downgrade.'};
    const road=this.roads.find(r=>r.id===id);
    if(!road)return {ok:false,message:'Point at a city road.'};
    const blocked=message=>({ok:false,road,message});
    if(road.gateway)return blocked('The regional entrance cannot be changed.');
    const current=road.sourceEntry??STREET_ENTRY,profile=this.trafficRules?.paths[current.toString(16).padStart(8,'0')],target=profile?.[direction];
    if(!target||target===current)return blocked(`This road has no further ${direction}.`);
    const next=this.trafficRules?.paths[target.toString(16).padStart(8,'0')];
    if(!BUILDABLE_ROADS.some(r=>r.entry===target)||!next)return blocked('The original target road is not implemented yet.');
    const width=this.roadWidth(road);
    if(width!==this.roadWidth({sourceEntry:target}))return blocked('A different road width requires rebuilding.');
    if(!Number.isFinite(profile.unitCost)||!Number.isFinite(next.unitCost)||profile.unitCost<0||next.unitCost<0)return blocked('Original road prices are unavailable.');
    if(![road.a?.x,road.a?.y,road.b?.x,road.b?.y].every(Number.isFinite))return blocked('This road geometry is unavailable.');
    // Browser pricing adaptation: native unit costs, straight length and a
    // nonnegative difference. Exact native upgrade cost/rounding is unresolved.
    const cost=Math.ceil(Math.hypot(road.b.x-road.a.x,road.b.y-road.a.y)*Math.max(0,next.unitCost-profile.unitCost)),
      name=BUILDABLE_ROADS.find(r=>r.entry===target).name;
    if(!Number.isSafeInteger(cost))return blocked('This road cost is unavailable.');
    if(cost>0&&this.cash<cost)return {ok:false,road,target,cost,name,message:`Not enough simoleons · §${cost.toLocaleString()} required.`};
    return {ok:true,road,target,cost,name,message:`${name} · §${cost.toLocaleString()} · provisional pricing`};
  }
  changeRoad(id,direction='upgrade'){
    const plan=this.roadChangePlan(id,direction);if(!plan.ok)return {ok:false,message:plan.message};
    this.cash-=plan.cost;plan.road.sourceEntry=plan.target;this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;this.revision++;this.recompute();
    return {ok:true,message:`Road ${direction==='upgrade'?'upgraded':'downgraded'} · ${plan.name} · §${plan.cost.toLocaleString()}`};
  }
  parcel(point, category, rotation = 0, assetId,alignRoad=false,varietyPolicy=this.varietyPolicy) {
    if(![point?.x,point?.y,rotation].every(Number.isFinite))return null;
    const candidates = ["r","c","i"].includes(category)&&varietyPolicy===1?initialZoneVariants(this.catalog,category):this.assets(category).filter(asset=>!["r","c","i"].includes(category)||(asset.addedBy!=='rci-variety'&&(this.developmentPolicy===1?asset.density===1:asset.addedBy!=='density-growth')));
    if (!candidates.length) return null;
    const low = candidates.filter((a) => !a.name.includes("D2"));
    const chosen = assetId===undefined ? (['power','water'].includes(category)?candidates[0]:(low.length ? low : candidates)[
      this.lots.filter((l) => l.category === category).length %
        (low.length || candidates.length)
    ]) : candidates.find(asset=>asset.id===assetId);
    if(!chosen)return null;
    const size = chosen.size;
    let x = snap(point.x),
      y = snap(point.y),
      angle = rotation;
    const near = nearestOnRoad(point, this.roads);
    if(alignRoad&&near&&!['r','c','i'].includes(category)){
      ({x,y}=snapInFrame(point,constructionFrame(near)));
      const side=(point.x-near.point.x)*-Math.sin(near.angle)+(point.y-near.point.y)*Math.cos(near.angle);
      angle=near.angle+rotation+(side<0?Math.PI:0);
    }
    if ("rci".includes(category) && category.length === 1 && near) {
      angle = near.angle;
      const dx = Math.cos(angle),
        dy = Math.sin(angle),
        along = snap(
          (point.x - near.road.a.x) * dx + (point.y - near.road.a.y) * dy,
          size[0],
        );
      const side =
        (point.x - near.point.x) * -dy + (point.y - near.point.y) * dx >= 0
          ? 1
          : -1;
      x =
        near.road.a.x +
        dx * along -
        dy * side * (size[1] / 2 + this.roadWidth(near.road) / 2 + 2);
      y =
        near.road.a.y +
        dy * along +
        dx * side * (size[1] / 2 + this.roadWidth(near.road) / 2 + 2);
      if (side < 0) angle += Math.PI;
    }
    const w =
        Math.abs(Math.cos(angle)) * size[0] +
        Math.abs(Math.sin(angle)) * size[1],
      h =
        Math.abs(Math.sin(angle)) * size[0] +
        Math.abs(Math.cos(angle)) * size[1];
    return {
      x,
      y,
      w,
      h,
      angle,
      category,
      asset: chosen.id,
      age: 0,
      occupancy: 0,
      grown: false,
      abandoned: false,
      connected: false,
      powered: false,
      watered: false,
    };
  }
  zoneArea(a,b,category){
    const plan=areaZonePlan(this,a,b,category);if(!plan.ok)return {ok:false,message:plan.message};
    for(const lot of plan.lots){lot.id=this.nextId++;this.lots.push(lot);}
    this.revision++;this.recompute();return {ok:true,message:plan.message,count:plan.lots.length};
  }
  canPlace(lot,{clearedLots=[],clearedRoads=[]}={}) {
    const clearedLotSet=new Set(clearedLots),clearedRoadSet=new Set(clearedRoads);
    if (!lot) return "This asset is unavailable.";
    if (this.terrain && !this.terrain.dryFootprint(lot.x, lot.y, lot.w, lot.h))
      return "This lot is in water.";
    if (
      Math.abs(lot.x) + lot.w / 2 > CITY_HALF ||
      Math.abs(lot.y) + lot.h / 2 > CITY_HALF
    )
      return "Outside the city boundary.";
    if (
      this.lots.some(
        (l) => !clearedLotSet.has(l)&&
          Math.abs(l.x - lot.x) < (l.w + lot.w) / 2 - 1 &&
          Math.abs(l.y - lot.y) < (l.h + lot.h) / 2 - 1 &&
          lotsOverlap(l,this.asset(l)?.size,lot,this.asset(lot)?.size),
      )
    )
      return "This lot is occupied.";
    if (
      this.roads.some(
        (r) => !clearedRoadSet.has(r)&&this.roadOverlapsLot(r,lot),
      )
    )
      return "Keep the building clear of the road.";
    const near = nearestOnRoad(lot, this.roads.filter(r=>!clearedRoadSet.has(r)));
    if (
      !near ||
      near.distance >
        Math.max(lot.w, lot.h) / 2 + this.roadWidth(near.road) / 2 + 20
    )
      return "Place beside a road.";
    return "";
  }
  placementPlan(lot,autoDemolish=false){
    if(!lot)return {ok:false,message:'This asset is unavailable.',clearedLots:[],clearedRoads:[]};
    const clearedLots=autoDemolish?this.lots.filter(old=>lotsOverlap(old,this.asset(old)?.size,lot,this.asset(lot)?.size)):[],
      clearedRoads=autoDemolish?this.roads.filter(road=>this.roadOverlapsLot(road,lot)):[];
    const blocked=message=>({ok:false,lot,message,clearedLots:[],clearedRoads:[]});
    const retirement=this.preflightLotRetirement(clearedLots);if(!retirement.ok)return blocked(retirement.message);
    if(clearedRoads.some(road=>road.gateway))return blocked('The regional entrance cannot be demolished.');
    const reason=this.canPlace(lot,{clearedLots,clearedRoads});if(reason)return blocked(reason);
    if(this.lots.length-clearedLots.length>=5000)return blocked('This development city has reached its lot limit.');
    const cost=this.constructionCost(this.asset(lot));if(cost>this.cash)return blocked('Not enough simoleons.');
    return {ok:true,lot,cost,clearedLots,clearedRoads,message:`${this.asset(lot).displayName||this.asset(lot).name} · §${cost.toLocaleString()}${this.clearanceMessage(clearedLots,clearedRoads)}`};
  }
  plop(point, category, rotation = 0, assetId,autoDemolish=false,alignRoad=false,varietyPolicy=this.varietyPolicy) {
    const lot = this.parcel(point, category, rotation, assetId,alignRoad,varietyPolicy),plan=this.placementPlan(lot,autoDemolish);
    if(!plan.ok)return {ok:false,message:plan.message};
    const {cost}=plan;
    const charge=stageConstruction(this.economyRules,this.cash,this.constructionUnits(this.asset(lot)));
    if(!charge.ok)return {ok:false,message:charge.message};
    const unitControls=this.unitControlRules?.assets[lot.asset]?initializeUnitControls(this.unitControlRules,lot.asset):undefined;
    if(this.maintenancePolicy===1&&unitControls)utilityMaintenanceTotal(this.unitControlRules,this.economyRules,lot.asset,unitControls);
    if(plan.clearedLots.length){const cleared=new Set(plan.clearedLots);this.lots=this.lots.filter(lot=>!cleared.has(lot));}
    if(plan.clearedRoads.length){const cleared=new Set(plan.clearedRoads);this.roads=this.roads.filter(road=>!cleared.has(road));this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;}
    this.cash=charge.cash;
    if(varietyPolicy===1)this.varietyPolicy=1;
    lot.id = this.nextId++;
    if (["power","water","civic"].includes(category)) {
      lot.grown = true;
      lot.occupancy = 1;
    }
    if(unitControls)lot.unitControls=unitControls;
    this.lots.push(lot);
    this.revision++;
    this.recompute();
    return {
      ok: true,
      message: ["power","water","civic"].includes(category)
        ? `${this.asset(lot).name} built · §${cost.toLocaleString()}`
        : "Zone marked. Buildings grow beside connected roads.",
      clearedLots:plan.clearedLots.length,clearedRoads:plan.clearedRoads.length,
    };
  }
  canToggle(lot){return !!lot&&!!this.unitControlRules?.assets[lot.asset]&&lot.grown&&!lot.abandoned;}
  unitIsOpen(lot){return !lot.unitControls||controlsAreOpen(lot.unitControls);}
  toggleUnit(id){
    const lot=this.lots.find(l=>l.id===id);
    if(!this.canToggle(lot))return {ok:false,message:"Select an operating utility building."};
    const current=lot.unitControls??initializeUnitControls(this.unitControlRules,lot.asset);
    const result=toggleUnitControls(this.unitControlRules,lot.asset,current);
    if(this.maintenancePolicy===1)utilityMaintenanceTotal(this.unitControlRules,this.economyRules,lot.asset,result.state);
    lot.unitControls=result.state;this.lastControlTrace=result.trace;this.revision++;this.recompute();
    return {ok:true,message:this.unitIsOpen(lot)?"Utility reopened.":"Utility shut down."};
  }
  bulldoze(point) {
    const selected=this.lotAt(point),idx=selected?this.lots.indexOf(selected):-1;
    if (idx >= 0) {
      const retirement=this.preflightLotRetirement([selected]);if(!retirement.ok)return{ok:false,message:retirement.message};
      this.lots.splice(idx, 1);
      this.revision++;
      this.recompute();
      return { ok: true, message: "Lot cleared." };
    }
    const n = this.roadAt(point);
    if (n && !n.road.gateway) {
      this.roads = this.roads.filter((r) => r.id !== n.road.id);
      this.nativeRoadRevision=(this.nativeRoadRevision+1)>>>0;
      this.revision++;
      this.recompute();
      return { ok: true, message: "Road removed." };
    }
    return { ok: false, message: "Select a lot or a city road to bulldoze." };
  }
  lotRoad(lot){
    const previous=this.roadAccessCache.get(lot);
    if(previous&&previous.roadKey===this.connectionKey&&previous.x===lot.x&&previous.y===lot.y)return previous.near;
    const near=nearestOnRoad(lot,this.roads);this.roadAccessCache.set(lot,{roadKey:this.connectionKey,x:lot.x,y:lot.y,near});return near;
  }
  jobSlots(lot){
    const asset=this.asset(lot),units=['civic','power','water'].includes(lot.category)?this.constructionUnits(asset):[asset];
    if(lot.category==='r'||!lot.grown||lot.abandoned)return {capacity:0,open:0};
    let capacity=0,open=0;
    for(const unit of units){
      const count=getProp(unit,'0a7917c3',getProp(unit,'0a7917cb')/2);capacity+=count;
      const profile=this.unitControlRules?.workforce?.profiles[unit.id],state=lot.unitControls?.units.find(state=>state.asset===unit.id);
      if(profile&&state){const bit=1n<<BigInt(this.unitControlRules.flags.OpenForBusiness),result=knownSinkFlags(profile.commonFlags,{knownMask:bit,flags:state.open?bit:0n});if(result.status==='blocked')continue;}
      open+=count;
    }
    return {capacity,open};
  }
  maintenanceCost(lot){
    if(this.maintenancePolicy===1&&this.unitControlRules?.assets[lot.asset])return utilityMaintenanceTotal(this.unitControlRules,this.economyRules,lot.asset,lot.unitControls);
    const asset=this.asset(lot),units=['civic','power','water'].includes(lot.category)?this.constructionUnits(asset):[asset];
    return units.reduce((sum,unit)=>sum+getProp(unit,'09ae19d7'),0);
  }
  connectedRoads() {
    const key = JSON.stringify(this.roads) + !!this.trafficRules;
    if (this.connectionKey === key) return this.connectionCache;
    this.roadNetwork = buildRoadNetwork(
      this.roads,
      this.trafficRules,
      undefined,
      this.trafficRules?.carAgents["40e0c600:66b91bdf"],
    );
    this.connectionKey = key;
    this.connectionCache = this.roadNetwork.reachableRoads;
    return this.connectionCache;
  }
  recompute() {
    this.synchronizeNativeUnits();
    const connected = this.connectedRoads();
    for (const lot of this.lots) {
      const n = this.lotRoad(lot);
      lot.connected =
        !!n &&
        connected.has(n.road.id) &&
        n.distance <=
          Math.max(lot.w, lot.h) / 2 + this.roadWidth(n.road) / 2 + 20;
    }
    let workers = 0,
      shoppers = 0,
      children = 0;
    let population = 0,
      jobs = 0,
      jobCapacity = 0,
      income = 0,
      expenses = 0,
      power = 0,
      water = 0,
      powerNeed = 0,
      waterNeed = 0;
    const budgetCategories={};
    for (const l of this.lots) {
      const a = this.asset(l);
      if (!l.grown || l.abandoned) continue;
      const group=cityBudgetGroup(l,a),ledger=budgetCategories[group]??=({income:0,expenses:0});
      if (l.category === "r") {
        population += getProp(a, "0a7917cb") * l.occupancy;
        const roles = residentialRoles(a);
        workers += roles.workers * l.occupancy;
        shoppers += roles.shoppers * l.occupancy;
        children += roles.children * l.occupancy;
      }
      const units=['civic','power','water'].includes(l.category)?this.constructionUnits(a):[a];
      const slots=this.jobSlots(l);jobs+=slots.open;jobCapacity+=slots.capacity;
      const maintenance=this.maintenanceCost(l);expenses+=maintenance;ledger.expenses+=maintenance;
      if (l.connected) {
        powerNeed +=
          units.reduce((sum,unit)=>sum+getProp(unit,"0b88904e")/Math.max(1,getProp(unit,"0afb9882",72)),0) *
          l.occupancy;
        waterNeed +=
          units.reduce((sum,unit)=>sum+getProp(unit,"0c09da65")/Math.max(1,getProp(unit,"0c09da6a",72)),0) *
          l.occupancy;
        if (l.category === "power" && this.unitIsOpen(l))
          power +=
            units.reduce((sum,unit)=>sum+(unit.category==='turbine'?getProp(unit,"0bc4ff33"):unit.category==='module'?getProp(unit,"0afb9881"):0)/Math.max(1,getProp(unit,"0afb9883",2)),0);
        if (l.category === "water" && this.unitIsOpen(l))
          water +=
            units.reduce((sum,unit)=>sum+(unit.waterProducer===false?0:getProp(unit,"0cd9c693"))/Math.max(1,getProp(unit,"0c09da83",2)),0);
        if (["r", "c", "i"].includes(l.category)){
          const tax=(getProp(a, "0a7917c4", 10) * l.occupancy * this.tax) / 9;
          income+=tax;ledger.income+=tax;
        }
      }
    }
    for (const l of this.lots) {
      l.powered = l.connected && power > 0 && power >= powerNeed;
      l.watered = l.connected && water > 0 && power > 0 && water >= waterNeed;
    }
    let active = this.lots.filter((l) => l.grown && l.category === "r"),
      happy = active.length
        ? active.reduce(
            (s, l) =>
              s +
              (l.connected ? 25 : 0) +
              (l.powered ? 30 : 0) +
              (l.watered ? 30 : 0) +
              (jobs >= workers ? 15 : 0),
            0,
          ) / active.length
        : 50;
    this.stats = {
      population: Math.floor(population),
      workers: Math.floor(workers),
      shoppers: Math.floor(shoppers),
      children: Math.floor(children),
      jobs: Math.floor(jobs),
      jobCapacity:Math.floor(jobCapacity),
      income,
      expenses,
      budgetCategories,
      power,
      water,
      powerNeed,
      waterNeed,
      happiness: Math.round(happy),
    };
  }
  densityStatus(lot){
    const near=this.lotRoad(lot),density=densityOf(this.asset(lot)),limit=roadDensity(this,near),wait=DENSITY_WAIT[density];
    if(!wait)return {density,limit,progress:100,reason:'Maximum density'};
    const progress=Math.min(100,Math.floor((lot.growthProgress||0)/wait*100));
    let reason=!lot.grown?'Waiting for the first building':!lot.connected?'Needs a connected road':!lot.powered||!lot.watered?'Needs power and water':this.tax>12?'Taxes are limiting growth':lot.occupancy<.9?'Waiting for occupancy':limit<=density?'Upgrade the adjoining road':'Developing';
    if(reason==='Developing'&&progress>=100)reason=cachedDensityDevelopmentPlan(this,lot,near).reason||'Ready for the next simulation step';
    return {density,limit,progress,reason,paused:reason!=='Developing'&&reason!=='Ready for the next simulation step'};
  }
  advanceFrame(delta){
    if(typeof this.nativeTraffic?.advanceFrame!=='function')throw Error('Original continuous native traffic owner required');
    const result=this.nativeTraffic.advanceFrame(delta);
    if(!Number.isInteger(result?.ticks)||result.ticks<0)throw Error('Original native frame tick result required');
    if(result.ticks)this.tick(result.ticks,{nativeTraffic:false});
    return result;
  }
  tick(minutes = 1,{nativeTraffic=true}={}) {
    for (let n = 0; n < minutes; n++) {
      if(nativeTraffic)this.nativeTraffic?.advanceTick();
      this.minute++;
      this.recompute();
      const active=new Set(this.lots);
      for (const l of this.lots) {
        if(!active.has(l))continue;
        l.age++;
        if (!l.grown && l.connected && l.age >= 10) {
          l.grown = true;
          l.occupancy = 0.34;
          this.revision++;
          this.message("A new building has opened.");
        }
        if (l.grown && "rci".includes(l.category)) {
          const good = l.connected && l.powered && l.watered && this.tax <= 12;
          const target = good ? 1 : l.connected ? 0.34 : 0;
          l.occupancy = Math.max(
            0,
            Math.min(1, l.occupancy + Math.sign(target - l.occupancy) * 0.012),
          );
          if(this.developmentPolicy===1&&!l.abandoned){for(const removed of advanceDensity(this,l,this.lotRoad(l),good))active.delete(removed);}
          if (!l.abandoned && !l.connected && l.age > 240 && l.occupancy === 0) {
            l.abandoned = true;
            this.revision++;
          }
        }
      }
      if (this.minute % 60 === 0) {
        this.budgetTrace = settleCityBudget(
          this.economyRules,
          this.cash,
          this.stats.income,
          this.stats.expenses,
        );
        this.cash = this.budgetTrace.cash;
        if (this.cash === 0) this.message("The city has run out of funds.");
      }
      if (this.minute % 30 === 0) this.recompute();
    }
    this.recompute();
  }
  serialize() {
    this.synchronizeNativeUnits(true);
    return JSON.stringify({
      format: 1,
      ...(this.nativeUnits?{nativeUnits:this.nativeUnits.snapshot()}:{}),
      ...(this.nativeHidden?{nativeHidden:this.nativeHidden.snapshot()}:{}),
      ...(this.nativeGlobals?{nativeGlobals:this.nativeGlobals.snapshot()}:{}),
      ...(this.nativeMaps?{nativeMaps:this.nativeMaps.snapshot()}:{}),
      ...(this.nativeTraffic?{nativeTraffic:this.nativeTraffic.snapshot()}:{}),
      developmentPolicy:this.developmentPolicy,
      ...(this.varietyPolicy===1?{varietyPolicy:1}:{}),
      maintenancePolicy:this.maintenancePolicy,
      minute: this.minute,
      speed: this.speed,
      cash: this.cash,
      tax: this.tax,
      nextId: this.nextId,
      roads: this.roads,
      lots: this.lots,
    });
  }
  restore(text,{nativeGlobalBootstrap=this.nativeGlobalBootstrap,nativeMapBootstrap=this.nativeMapBootstrap,terrain=this.terrain,authoredRoadCurves=this.authoredRoadCurves}={}) {
    const data = typeof text === "string" ? JSON.parse(text) : text;
    if (
      !Number.isInteger(data.nextId) ||
      data.nextId < 1 ||
      !Number.isFinite(data.tax) ||
      data.tax < 1 ||
      data.tax > 20 ||
      data.format !== 1 ||
      !Array.isArray(data.roads) ||
      !Array.isArray(data.lots) ||
      !Number.isFinite(data.cash) ||
      !Number.isFinite(data.minute) ||
      data.roads.length > 5000 ||
      data.lots.length > 5000
    )
      throw Error("Unsupported city save.");
    for (const r of data.roads)
      if (
        !r.a ||
        !r.b ||
        ![r.a.x, r.a.y, r.b.x, r.b.y].every(Number.isFinite) ||
        Math.hypot(r.a.x - r.b.x, r.a.y - r.b.y) < (r.curveSample===true?.2:1)
      )
        throw Error("Invalid road in city save.");
    for (const l of data.lots)
      if (
        !this.catalog.some((a) => a.id === l.asset) ||
        ![l.x, l.y, l.w, l.h].every(Number.isFinite)
      )
        throw Error("The save contains an unknown lot.");
    for(const lot of data.lots)if(lot.unitControls)validateUnitControls(this.unitControlRules,lot.asset,lot.unitControls);
    if(data.maintenancePolicy===1)for(const lot of data.lots)if(lot.grown&&!lot.abandoned&&this.unitControlRules?.assets[lot.asset])utilityMaintenanceTotal(this.unitControlRules,this.economyRules,lot.asset,lot.unitControls);
    const initializeLegacyNative=this.nativeTrafficFactory?.initializeUnownedLegacyCity===true&&
      ['nativeUnits','nativeGlobals','nativeHidden','nativeMaps','nativeTraffic'].every(key=>!Object.hasOwn(data,key))&&
      this.nativeUnitDefinitions&&this.nativeGlobalDefinitions&&this.nativeRegionalDefinitions&&
      nativeGlobalBootstrap&&this.nativeMapDefinitions&&nativeMapBootstrap;
    let nativeUnits=null;
    if(data.nativeUnits&&!this.nativeUnitDefinitions)throw Error('Original native unit definitions are required to preserve this city save');
    if(this.nativeUnitDefinitions){
      nativeUnits=new NativeCityUnits(this.nativeUnitDefinitions.secondary,this.nativeUnitDefinitions.resources);
      if(initializeLegacyNative)nativeUnits.initializeFreshPool();
      if(data.nativeUnits)nativeUnits.restore(data.nativeUnits,data.lots);
      nativeUnits.reconcile(data.lots);
    }
    let nativeGlobals=null;
    if(data.nativeGlobals){
      if(!this.nativeGlobalDefinitions||!nativeGlobalBootstrap)throw Error('Original native global definitions and site are required to preserve this city save');
      nativeGlobals=new NativeCityGlobals(this.nativeGlobalDefinitions,nativeGlobalBootstrap).restore(data.nativeGlobals);
    }else if(initializeLegacyNative)nativeGlobals=new NativeCityGlobals(this.nativeGlobalDefinitions,nativeGlobalBootstrap);
    let nativeHidden=null;
    if(data.nativeHidden){
      if(!this.nativeRegionalDefinitions||!nativeGlobalBootstrap||!nativeUnits?.pool)throw Error('Original regional definitions and shared Unit pool are required to preserve this city save');
      nativeHidden=new NativeHiddenUnits(this.nativeRegionalDefinitions,nativeUnits.pool,nativeGlobalBootstrap.key,this.clock).restore(data.nativeHidden);
      const hiddenSlots=new Set(nativeHidden.records.keys());
      for(const tree of nativeUnits.lots.values())for(const node of tree.nodes){
        if(node.runtime&&hiddenSlots.has(node.runtime.reference.slot))throw Error('A native Unit slot cannot belong to both a city lot and a regional Unit');
      }
    }else if(initializeLegacyNative)nativeHidden=new NativeHiddenUnits(this.nativeRegionalDefinitions,nativeUnits.pool,nativeGlobalBootstrap.key,this.clock).initializeBootstrap();
    let nativeMaps=null;
    if(data.nativeMaps){
      if(!this.nativeMapDefinitions||!nativeMapBootstrap)throw Error('Original native map definitions and site are required to preserve this city save');
      nativeMaps=new NativeCityMaps(this.nativeMapDefinitions,nativeMapBootstrap.key,nativeMapBootstrap.fields).restore(data.nativeMaps);
    }else if(initializeLegacyNative)nativeMaps=new NativeCityMaps(this.nativeMapDefinitions,nativeMapBootstrap.key,nativeMapBootstrap.fields);
    const nextState={
      developmentPolicy:data.developmentPolicy===1?1:0,
      varietyPolicy:data.varietyPolicy===1?1:0,
      maintenancePolicy:data.maintenancePolicy===1?1:0,
      minute: data.minute,
      speed: [0, 1, 3, 10].includes(data.speed) ? data.speed : 1,
      cash: data.cash,
      tax: data.tax,
      nextId: data.nextId,
      roads: data.roads,
      lots: data.lots,
      nativeUnits,
      nativeHidden,
      nativeGlobals,
      nativeGlobalBootstrap,
      nativeMaps,
      nativeMapBootstrap,
      terrain,
      authoredRoadCurves,
      nativeRoadRevision:(this.nativeRoadRevision+1)>>>0,
    };
    const nextTraffic=prepareNativeCityTraffic(this,this.nativeTrafficFactory,nextState,data.nativeTraffic??null);
    this.nativeTraffic?.detach();
    this.densityPlanCache=new WeakMap();this.roadAccessCache=new WeakMap();
    Object.assign(this,nextState);
    nextTraffic?.attach();
    this.revision++;
    this.recompute();
  }
  synchronizeNativeUnits(force=false){
    if(!this.nativeUnits)return;
    const previous=this.nativeUnitsOwnership;
    if(!force&&previous?.revision===this.revision&&previous.lots===this.lots&&previous.length===this.lots.length)return;
    this.nativeUnits.reconcile(this.lots,{beforeRetire:this.beforeNativeUnitRetire});
    this.nativeUnitsOwnership={revision:this.revision,lots:this.lots,length:this.lots.length};
  }
}
