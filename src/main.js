import {nativeServiceCategory,nativeCategoryItems,nativeCategoryAssets} from './native-menu-navigation.js';
import {mountNativeCityUI} from './native-city-ui.js';
import {mountNativeConstructionUI} from './native-construction-ui.js';
import {mountNativeInspector} from './native-inspector.js';
import {buildingInspectionState,roadInspectionState} from './inspection-state.js';
import {loadNativeCityMaps} from './native-city-maps.js';
import {appendFreeformAnchor} from './road-freeform-fit.js';
import {nativeShortcut,constrainedRoadShape} from './native-shortcuts.js';
import {mountOriginalPalettes} from './native-palettes.js';
import {mountOriginalToolbar} from './native-toolbar.js';
import { SurroundingsField } from "./surroundings.js";
import { RESOURCE_MAPS, MAP_MODE_COUNT } from "./resource-maps.js";
import { assetUrl } from "./assets.js";
import {constructionFrame} from "./construction-grid.js";
import { City, residentialRoles,nearestOnRoad } from "./simulation.js";
import { roadDensity } from "./density-development.js";
import { laneTable } from "./road-network.js";
import { roadProfile, BUILDABLE_ROADS, STREET_ENTRY } from "./road-surfaces.js";
import { CityView } from "./renderer.js";
import { PadInput } from "./input.js";
import { replayCityCommand } from "./offline-city.js";
import {openCityRecoveryStorage} from './city-recovery-storage.js';
import { RegionClient } from "./multiplayer.js";
import {loadNativeCityRuntimeAssets} from './native-city-runtime-assets.js';
import {createNativeCityRuntimeFactory} from './native-city-runtime.js';
import { HeightField, bootstrapRoads,indexAuthoredRoadCurves } from "./terrain.js";
import { terrainMaterial } from "./terrain-material.js";
import { RegionView } from "./region-view.js";
const $ = (id) => document.getElementById(id),
  tools = ["inspect", "road", "r", "c", "i", "power", "water", "bulldoze", "civic"];
let nativePalettes,nativeMenus,nativeSpeedPanel,nativeConstruction,nativeInspector;
let regionView,
  regionDefinitions = [],
  selectedTemplate = "cape-trinity",
  choiceSequence = 0;
let selectedRegion = "cape-trinity",
  pendingCommand = false,
  modelsReady;
const siteCache = new Map();
let terrainSite;
let openingSite = false;
async function cityLoading(message){
  $('city-loading').hidden=false;$('city-loading-message').textContent=message;
  document.body.setAttribute('aria-busy','true');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}
function finishCityLoading(){$('city-loading').hidden=true;document.body.removeAttribute('aria-busy');}
let previewMode = false;
let resetTarget=null,regionResetTarget=null,resetFlight=false;
async function loadTerrainSite(uid, template = selectedTemplate) {
  const key = `${template}:${uid}`;
  if (!siteCache.has(key))
    siteCache.set(
      key,
      (async () => {
        const base = `./assets/regions/${template}/`,
          manifest = await (await fetch(assetUrl(base + "region.json"))).json(),
          site = manifest.sites.find((s) => s.uid === uid);
        const [buffer, paths, ecology, surroundings,initialGlobals,nativeMapOwner] = await Promise.all([
          fetch(assetUrl(base + site.terrain.file)).then((r) =>
            r.arrayBuffer(),
          ),
          fetch(assetUrl(base + site.paths)).then((r) => r.json()),
          fetch(assetUrl(base + site.ecology.file)).then((r) =>
            r.arrayBuffer(),
          ),
          fetch(assetUrl(base + site.surroundings.file)).then(r=>{if(!r.ok)throw Error("Original regional surroundings could not load");return r.arrayBuffer()}),
          fetch(assetUrl(base+site.initialGlobals)).then(r=>{if(!r.ok)throw Error('Original city global state could not load');return r.json();}),
          loadNativeCityMaps(city.nativeMapDefinitions,`${manifest.template}:${site.uid}`,async file=>{const response=await fetch(assetUrl('./assets/'+file));if(!response.ok)throw Error('Original city resource map could not load');return response.arrayBuffer();}),
        ]);
        return {
          terrain: new HeightField(buffer, site.terrain, manifest),
          roads: bootstrapRoads(paths.curves),
          curves:paths.curves,
          authoredRoadCurves:indexAuthoredRoadCurves(paths.curves),
          units: paths.units,
          surroundings,
          nativeGlobalBootstrap:{key:`${manifest.template}:${site.uid}`,snapshot:initialGlobals},
          nativeMapBootstrap:{key:nativeMapOwner.site.key,fields:nativeMapOwner.site.fields.map(field=>({resource:field.resource,sha256:field.sha256,values:nativeMapOwner.baselines.get(field.resource)}))},
          ecology,
          manifest,
          site,
        };
      })(),
    );
  return siteCache.get(key);
}
const shared = document.body.dataset.multiplayer === "true";
const independentFrontend=location.hostname.endsWith('github.io')||document.body.dataset.independent==='true';
const backendBase=independentFrontend?new URL('https://www.id-recordings.com/simcity/'):new URL('./',location.href);
const connectionKey='simcity-connection:'+backendBase.href;
let savedConnection={};try{savedConnection=JSON.parse(localStorage.getItem(connectionKey)||'{}');}catch{}
let releaseCityLock,lockedCity;
let offlinePending=false,reconnectFlight=false,recoveryConflict=false,retryBatchState;
let nativeFrameVersion=0,lastRecoveryWrite=-Infinity;
let regionClient,
  selectedSite,
  serverRevision = 0,
  mine = false,
  ownsCity=false,
  refreshSequence = 0;
async function refreshCity() {
  if (!selectedSite) return;
  if (started && mine && !openingSite) return;
  const site = selectedSite,
    region = selectedRegion,
    template = selectedTemplate,
    sequence = ++refreshSequence;
  const snapshot = await regionClient.city(selectedRegion, site);
  if(openingSite)await cityLoading('Loading original terrain and region assets…');
  const layout = await loadTerrainSite(site, template);
  const terrainKey = `${template}:${site}`;
  if (
    site !== selectedSite ||
    region !== selectedRegion ||
    sequence !== refreshSequence
  )
    return;
  accumulator = 0;
  inspectedLotId=null;inspectedRoadId=null;nativeInspectionKey='';nativeInspector?.close();
  $("unit-toggle").hidden=true;
  serverRevision = snapshot.revision;
  ownsCity=snapshot.mine;mine=(snapshot.mine||snapshot.editable)&&!previewMode;
  city.trafficRules = view.trafficRules;
  city.drawingRules = view.drawingRules;
  const restoreSite={nativeGlobalBootstrap:layout.nativeGlobalBootstrap,nativeMapBootstrap:layout.nativeMapBootstrap,terrain:layout.terrain,authoredRoadCurves:layout.authoredRoadCurves};
  if (snapshot.state) city.restore(snapshot.state,restoreSite);
  else
    city.restore(
      new City(city.catalog, city.economyRules, {
        clock: city.clock,
        initialTicks: layout.site.initialTicks,
        terrain: layout.terrain,
        roads: layout.roads,
        roadTypes: view.roadTypes,
        trafficRules: view.trafficRules,
        drawingRules: view.drawingRules,
        unitControls: city.unitControlRules,
        nativeUnitDefinitions:city.nativeUnitDefinitions,
        nativeRegionalDefinitions:city.nativeRegionalDefinitions,
        nativeGlobalDefinitions:city.nativeGlobalDefinitions,
        nativeGlobalBootstrap:layout.nativeGlobalBootstrap,
        nativeMapDefinitions:city.nativeMapDefinitions,
        nativeMapBootstrap:layout.nativeMapBootstrap,
      }).serialize(),
      restoreSite,
    );
  city.developmentPolicy=1;
  city.terrain=layout.terrain;city.roadTypes=view.roadTypes;
  const recovery=regionClient.cache?.pending(region,site);
  city.maintenancePolicy=recovery?(recovery.maintenancePolicy===1?1:0):1;
  if(recovery){
    if(recovery.revision!==snapshot.revision)throw Error('The cached city and pending revision differ. Your recovery data is retained.');
    draft=structuredClone(recovery.draft);offlinePending=recovery.offlinePending===true||snapshot.offline===true;
    const batch=regionClient.cache.read('batch',region,site);retryBatch=batch?.batch;retryBatchState=batch?.state;
    if(recovery.state)city.restore(recovery.state,restoreSite);
    else for(const command of draft)replayCityCommand(city,command);
    recoveryConflict=snapshot.remoteRevision!==undefined&&(snapshot.remoteRevision!==serverRevision||snapshot.remoteEditable===false);
  }
  city.terrain = layout.terrain;
  city.authoredRoadCurves=layout.authoredRoadCurves;
  city.roadTypes = view.roadTypes;
  if (terrainSite !== terrainKey) {
    if(openingSite)await cityLoading('Preparing terrain textures and transport…');
    const [material] = await Promise.all([terrainMaterial(layout, view.renderer), view.interchanges.prepare(layout.units), view.highways.prepare(layout.curves,[0,0]), view.railways.prepare(layout.curves,[0,0])]);
    const surroundings = new SurroundingsField(layout.surroundings,layout.site.surroundings,layout.terrain);
    if(regionView.folder!==template||!regionView.ready){material.dispose();return;}
    const surroundingsMaterial = await terrainMaterial({terrain:surroundings,ecology:regionView.ecology,manifest:layout.manifest,
      site:{origin:layout.site.origin,maps:[],ecology:{...layout.manifest.ecology,origin:layout.manifest.ecology.origin.map((v,i)=>v-layout.site.origin[i])}}},
      view.renderer,{detailTextures:material.userData.detailTextures});
    if (
      site !== selectedSite ||
      region !== selectedRegion ||
      sequence !== refreshSequence
    ) {
      surroundingsMaterial.dispose();
      material.dispose();
      return;
    }
    view.setTerrain(layout.terrain, layout.roads, material);
    view.interchanges.set(layout.units, layout.manifest.seaZ);
    view.setSurroundings(surroundings,surroundingsMaterial);
    view.highways.set(layout.curves,[0,0],layout.manifest.seaZ,terrainKey);
    view.railways.set(layout.curves,[0,0],layout.manifest.seaZ,terrainKey);
    view.regionalConnections.set(layout.curves,layout.manifest.seaZ,view.roadTypes,terrainKey);
    terrainSite = terrainKey;
    setMapOverlay(view.overlayMode ?? 0);
  }
  document.querySelector(".city-name").textContent =
    `${snapshot.name} · ${ownsCity ? "Your city" : mine ? "Open city" : snapshot.claimed ? "Visiting" : "Unclaimed site"}`;
  $("creator-name").textContent=snapshot.creatorName?`Built by ${snapshot.creatorName}`:"Unclaimed city";
  $("save").disabled = !mine;
  $("reset-city").hidden=!mine;
  $("city-permission").hidden=!ownsCity;$("city-permission").textContent=snapshot.protected?"Protected 🔒":"Open 🔓";$("city-permission").dataset.protected=String(!!snapshot.protected);
  for (const button of document.querySelectorAll("[data-speed]")) {
    button.disabled = !mine;
    button.classList.toggle(
      "active",
      Number(button.dataset.speed) === city.speed,
    );
  }
  syncSpeedControls();
  $("tax").disabled = !mine;
  $("auto-demolish").disabled=!mine;
  for (const button of document.querySelectorAll("[data-tool], [data-zone-toggle]"))
    button.disabled = button.dataset.nativeUnavailable==='true'||(!mine && button.dataset.tool !== "inspect");
  if (!mine) {
    setTool("inspect");
    $("tool-title").textContent = previewMode
      ? "Site preview"
      : "Visiting city";
    $("tool-description").textContent = previewMode
      ? "Explore the terrain and regional road entrance before claiming this city."
      : "Inspect buildings and explore this city.";
    $("tool-hint").textContent = "Return to Region to claim an available site.";
  }
  $("tax").value = city.tax;
  $("tax-value").textContent = `${city.tax}%`;
  city.recompute();view.sync(city);
  $('save').textContent=draft.length?'Save city *':'Save city';
  updateConnectionStatus();updateHud();
}
let draft = [],
  saveFlight,
  retryBatch;
const AUTOSAVE_MS = 300000;
let gridEnabled=localStorage.getItem("simcity-construction-grid")!=="false";
let autoDemolish=localStorage.getItem("simcity-auto-demolish")==="true",constructionPreviewKey="",constructionPreviewPlan=null;
let autosaveEnabled =
  localStorage.getItem("simcity-region-autosave") === "true";
function recordDraft(command) {
  const previous = draft.at(-1);
  if (command.type === "ticks" && previous?.type === "ticks")
    previous.value += command.value;
  else draft.push(command);
  $("save").textContent = "Save city *";
  if($("native-export-pending"))$("native-export-pending").disabled=false;
  if(regionClient?.connectionState==='offline')offlinePending=true;
  persistRecovery();
}
function sharedCommand(command) {
  if (!mine) return;
  let result;
  switch (command.type) {
    case "road":
      result = city.road(command.a, command.b, command.sourceEntry,command.autoDemolish===true);
      break;
    case "road-arc":
      result=city.roadArc(command.a,command.handle,command.b,command.sourceEntry,command.autoDemolish===true);
      break;
    case "road-freeform":
      result=city.roadFreeform(command.anchors,command.sourceEntry,command.autoDemolish===true);
      break;
    case "road-circle":
      result=city.roadCircle(command.a,command.b,command.sourceEntry,command.autoDemolish===true,command.constrain!==false,command.drawingPolicy??0);
      break;
    case "road-rectangle":
      result=city.roadRectangle(command.a,command.b,command.sourceEntry,command.autoDemolish===true,command.square===true);
      break;
    case "road-change":
      result=city.changeRoad(command.roadId,command.direction);
      break;
    case "plop":
      result = city.plop(command.point, command.category, command.rotation, command.asset,command.autoDemolish===true,command.alignRoad===true,command.varietyPolicy===1?1:city.varietyPolicy);
      break;
    case "toggle":
      result=city.toggleUnit(command.lotId);
      break;
    case "bulldoze":
      result = city.bulldoze(command.point);
      break;
    case "tax":
      city.tax = command.value;
      city.recompute();
      $("tax-value").textContent = `${city.tax}%`;
      result = { ok: true };
      break;
    case "speed":
      city.speed = command.value;
      syncSpeedControls();
      result = { ok: true };
      break;
  }
  if (result?.ok) recordDraft(command);
  if (result?.message) toast(result.message);
  if(command.type==="toggle"&&result?.ok)void utilitySound(city.unitIsOpen(city.lots.find(l=>l.id===command.lotId)));
  else sound(result?.ok ? "select" : "alert");
  view.sync(city);
  updateHud();
}
async function saveRegion() {
  if (saveFlight) return saveFlight;
  if(resetFlight||$("reset-dialog").open)return;
  if (!mine || !selectedSite || !draft.length) return;
  retryBatch ??= {
    type: typeof city.nativeTraffic?.advanceFrame==='function'?'snapshot':"batch",
    development:1,
    maintenance:city.maintenancePolicy,
    actions: structuredClone(draft),
    id: crypto.randomUUID(),
    frameVersion:nativeFrameVersion,
  };
  const batch = retryBatch;
  retryBatchState??=JSON.parse(city.serialize());
  if(batch.type==='snapshot')batch.state=retryBatchState;
  // The immutable retry state has one durable copy, even when the wire
  // request itself carries a full native simulation checkpoint.
  const {state:wireState,...cachedBatch}=batch;
  try{regionClient.cache?.write('batch',{batch:cachedBatch,state:retryBatchState},selectedRegion,selectedSite);}catch(error){toast('Recovery cache could not be written: '+error.message);}
  saveFlight = (async () => {
    pendingCommand = true;
    try {
      const result = await regionClient.command(
        selectedRegion,
        selectedSite,
        serverRevision,
        batch,
        batch.id,
      );
      if (!result.ok){
        if(['stale_revision','not_owner'].includes(result.code))recoveryConflict=true;
        throw Error(
          result.code === "stale_revision"
            ? "Another tab saved this city. Your unsaved work is retained; close the other tab before resolving the conflict."
            : result.code || "Save rejected",
        );}
      serverRevision = result.revision;
      // A tick entry can grow during the request. Subtract only the saved ticks.
      for (const action of batch.actions) {
        if (
          action.type === "ticks" &&
          draft[0]?.type === "ticks" &&
          draft[0].value > action.value
        )
          draft[0].value -= action.value;
        else draft.shift();
      }
      if(batch.type==='snapshot'&&nativeFrameVersion!==batch.frameVersion&&!draft.length)draft.push({type:'native-frame'});
      const committedSnapshot={uid:selectedSite,name:document.querySelector('.city-name').textContent.split(' · ')[0],creatorName:$("creator-name").textContent.replace(/^Built by /,''),mine:ownsCity,editable:true,protected:$("city-permission").dataset.protected==="true",claimed:true,revision:serverRevision,state:retryBatchState};
      retryBatch = null;retryBatchState=null;offlinePending=false;recoveryConflict=false;
      regionClient.cache?.commit(selectedRegion,selectedSite,committedSnapshot,draft.length?{revision:serverRevision,draft,offlinePending:false,maintenancePolicy:city.maintenancePolicy,...(typeof city.nativeTraffic?.advanceFrame==='function'?{state:JSON.parse(city.serialize())}:{})}:null);updateConnectionStatus();
      $("save").textContent = draft.length ? "Save city *" : "Save city";
      if(!draft.length&&city.maintenancePolicy===0){city.maintenancePolicy=1;city.recompute();updateHud();}
      toast("City saved to the region.");
    } catch (error) {
      if(!regionClient.online)offlinePending=true;persistRecovery();updateConnectionStatus();
      toast(`Not saved: ${error.message}`);
    } finally {
      pendingCommand = false;
      saveFlight = null;
    }
  })();
  return saveFlight;
}
async function openCityReset(target){
  if(!target||openingSite||resetFlight||saveFlight){toast('Wait for the current city operation to finish.');return;}
  try{await acquireCityLock(target.region,target.uid);}catch(error){toast(error.message);return;}
  resetTarget={...target,id:crypto.randomUUID()};keys.clear();drag=null;padRoad=null;view?.showGhost(null);
  $('reset-heading').textContent=`Start ${target.name} over?`;$('reset-status').textContent='';
  $('reset-cancel').disabled=$('reset-confirm').disabled=false;$('reset-dialog').showModal();$('reset-cancel').focus();
}
$('reset-selected').onclick=()=>openCityReset(regionResetTarget);
$('reset-city').onclick=()=>{if(mine&&started)openCityReset({region:selectedRegion,uid:selectedSite,revision:serverRevision,name:document.querySelector('.city-name').textContent.split(' · ')[0]});};
$('reset-cancel').onclick=()=>{if(!resetFlight)$('reset-dialog').close();};
$('reset-dialog').addEventListener('cancel',event=>{if(resetFlight)event.preventDefault();});
$('reset-dialog').addEventListener('close',()=>{if(!started){releaseCityLock?.();releaseCityLock=null;}});
$('reset-confirm').onclick=async()=>{
  if(!resetTarget||resetFlight)return;const target=resetTarget;let committed=false;resetFlight=true;
  $('reset-cancel').disabled=$('reset-confirm').disabled=true;$('reset-status').textContent='Resetting city…';
  try{
    const result=await regionClient.reset(target.region,target.uid,target.revision,target.id);
    if(!result.ok)throw Error(result.code==='stale_revision'?'The city changed in another tab. Close this dialog, refresh the region and confirm again.':result.code||'Reset rejected');
    committed=true;
    regionClient.cache?.remove('draft',target.region,target.uid);regionClient.cache?.remove('batch',target.region,target.uid);regionClient.cache?.remove('city',target.region,target.uid);
    retryBatchState=null;offlinePending=false;recoveryConflict=false;
    if(selectedRegion===target.region&&selectedSite===target.uid){
      draft=[];retryBatch=null;serverRevision=result.revision;accumulator=0;inspectedLotId=null;$('save').textContent='Save city';
      if(started){openingSite=true;try{await refreshCity();setTool('inspect');}finally{openingSite=false;}}
    }
    lastSave=performance.now();$('reset-dialog').close();sound('select');toast('City reset. Your claim is kept.');
    await regionChoices(true);
  }catch(error){if(committed){$('reset-dialog').close();toast('City reset. Reload if the fresh city did not appear.');}else $('reset-status').textContent=`Not reset: ${error.message}`;}
  finally{resetFlight=false;$('reset-cancel').disabled=$('reset-confirm').disabled=false;}
};
async function regionChoices(fresh = false) {
  const sequence = ++choiceSequence;
  const regions = await regionClient.regions(fresh),
    regionSelect = $("region-select"),
    select = $("region-site"),
    previous = select.value;
  if (sequence !== choiceSequence) return;
  regionSelect.replaceChildren();
  for (const region of regions) {
    const option = document.createElement("option");
    option.value = region.id;
    option.textContent = `${region.name} - ${region.sites.filter((s) => !s.claimed).length} free cities`;
    regionSelect.append(option);
  }
  regionSelect.value = selectedRegion;
  const active = regions.find((r) => r.id === selectedRegion) || regions[0];
  selectedRegion = active.id;
  $("region-heading").textContent = `Build ${active.name} together.`;
  $("region-summary").textContent =
    `${regions.length} public regions · ${regions.reduce((n, r) => n + r.sites.length, 0)} city sites · ${regions.reduce((n, r) => n + r.sites.filter((s) => !s.claimed).length, 0)} available. Regional updates every 5 minutes.`;
  $("region-map").setAttribute(
    "aria-label",
    `${active.name} region. Tap a city plot or choose a city using the list below.`,
  );
  const definition = regionDefinitions.find(
    (d) => d.template === active.template,
  );
  if (!definition)
    throw Error("Unknown original region template. Reload the game.");
  selectedTemplate = definition.folder;
  select.replaceChildren();
  for (const site of active.sites) {
    const option = document.createElement("option");
    option.value = site.uid;
    const mayor = site.claimed ? ` · Mayor: ${site.creatorName?.trim() || "Guest mayor"}` : "";
    option.textContent = `${site.name}${mayor} - ${site.mine ? "Your city" : site.editable ? "Open — editable" : site.claimed ? "Protected — visit only" : "Available to claim"}`;
    select.append(option);
  }
  if ([...select.options].some((o) => o.value === previous))
    select.value = previous;
  const update = () => {
    const site = active.sites.find((s) => s.uid === Number(select.value));
    regionResetTarget=(site.mine||site.editable)?{region:selectedRegion,uid:site.uid,revision:site.revision,name:site.name}:null;
    $("reset-selected").hidden=!(site.mine||site.editable);
    $("reset-selected").disabled=openingSite;
    $("play").textContent = site.mine
      ? "Continue city"
      : site.editable
        ? "Edit open city"
        : site.claimed
        ? "Visit protected city"
        : "Claim city & play";
    regionView?.update(active.sites, Number(select.value));
  };
  select.onchange = update;
  regionSelect.onchange = () => {
    selectedRegion = regionSelect.value;
    selectedSite = null;
    mine = false;
    refreshSequence++;
    void regionChoices().catch((error) => toast(error.message));
  };
  $("play").disabled = true;
  $("preview").disabled = true;
  await regionView?.load(selectedTemplate);
  if (sequence !== choiceSequence) return;
  $("play").disabled = openingSite;
  $("preview").disabled = openingSite;
  update();
}


const descriptions = {
  inspect: [
    "Welcome, Mayor.",
    "Connect a road to the regional entrance, then zone homes and jobs beside it.",
    "Click a building to see its status.",
  ],
  road: [
    "Roads",
    "Drag in any direction. Roads snap to nearby road edges and ends so your city joins the regional entrance.",
    "§4 / metre · provisional pricing",
  ],
  r: [
    "Residential zones",
    "Paint homes beside roads. Residents need jobs, power and water to thrive.",
    "Zoning is free · Hold and drag to paint",
  ],
  c: [
    "Commercial zones",
    "Shops provide jobs for residents. Place them on connected roads.",
    "Zoning is free · Hold and drag to paint",
  ],
  i: [
    "Industrial zones",
    "Factories provide jobs. Leave room for their larger footprints.",
    "Zoning is free · Hold and drag to paint",
  ],
  power: [
    "Wind power plant",
    "A wind plant includes one small turbine. Connect the plant to the road network.",
    "§8,000 construction · §80 / hour",
  ],
  water: [
    "Water tower",
    "Supplies water to connected buildings. The tower also needs power.",
    "§3,500 construction · §100 / hour",
  ],
  bulldoze: [
    "Bulldoze",
    "Clear zones, buildings or city roads. The regional entrance stays in place.",
    "Click to remove · No refund",
  ],
  civic: ["Buildings & parks","Choose an original civic building or park, then place it beside a road.","Original construction prices and upkeep"],
};
let city,
  view,
  tool = "inspect",
  rotation = 0,
  roadEntry = STREET_ENTRY,
  roadAction = 'build',
  roadShape = 'straight',
  roadShiftConstrain = false,
  roadPreviewKey = '',
  roadPreviewPlan = null,
  inspectedLotId = null,
  inspectedRoadId = null,
  nativeInspectionKey = '',
  started = false,
  drag = null,
  mouse = { x: innerWidth * 0.55, y: innerHeight * 0.5 },
  lastPaint = "",
  lastTime = performance.now(),
  accumulator = 0,
  lastHud = 0,
  lastSave = 0,
  toastUntil = 0,
  padRoad = null,
  civicAssetId = null,
  civicReady = false,
  civicChoiceSequence = 0,
  mouseOverCanvas = false,
  hadPad = false;
const keys = new Set(),
  pad = new PadInput();
const audio = { context: null, buffers: {}, enabled: true, volume: 0.45 };
async function unlockAudio() {
  audio.context ??= new AudioContext();
  await audio.context.resume();
  audio.loading ??= Promise.all(
    ["select", "alert", "objective", "mission"].map(async (name) => {
      if (audio.buffers[name]) return;
      try {
        const response = await fetch(assetUrl(`./assets/audio/${name}.ogg`));
        audio.buffers[name] = await audio.context.decodeAudioData(
          await response.arrayBuffer(),
        );
      } catch (error) {
        console.warn("Original sound unavailable", name, error);
      }
    }),
  );
  await audio.loading;
  audio.loading = null;
}
async function preloadUtilitySounds(){
  if(!audio.enabled||!audio.context||(audio.buffers["switch-on"]&&audio.buffers["switch-off"]))return;
  audio.utilityLoading ??= Promise.all(["switch-on","switch-off"].map(async name=>{
    if(audio.buffers[name])return;
    try{const response=await fetch(assetUrl(`./assets/audio/${name}.ogg`));if(!response.ok)throw Error("Missing original switch sound");audio.buffers[name]=await audio.context.decodeAudioData(await response.arrayBuffer());}
    catch(error){console.warn("Original switch sound unavailable",name,error);}
  }));
  await audio.utilityLoading;
  audio.utilityLoading=null;
}
async function utilitySound(open){if(!audio.enabled||!audio.context)return;await preloadUtilitySounds();sound(open?"switch-on":"switch-off");}
function sound(name) {
  if (!audio.enabled || !audio.context || !audio.buffers[name]) return;
  const source = audio.context.createBufferSource(),
    gain = audio.context.createGain();
  source.buffer = audio.buffers[name];
  gain.gain.value = audio.volume;
  source.connect(gain).connect(audio.context.destination);
  source.start();
}
function toast(message) {
  $("toast").textContent = message;
  $("toast").style.opacity = "1";
  toastUntil = performance.now() + 4000;
}
function currentRoadShape(){return constrainedRoadShape(roadShape,roadShiftConstrain);}
function showMapOptions(){setTool('inspect');nativePalettes?.showCity();$('tool-title').textContent='City map views';$('tool-description').textContent='Original terrain and resource information.';$('tool-hint').textContent='These maps show the original starting conditions.';}
function showCityOptions(){nativeSpeedPanel?.openPanel('budget');}
function setTool(next) {
  nativeSpeedPanel?.closePanel();
  nativeInspector?.close();nativeInspectionKey='';inspectedRoadId=null;
  tool = next;
  nativePalettes?.showTool(tool);
  nativeConstruction?.show(tool);
  $("native-city-menu")?.removeAttribute("open");
  $("tool-panel").scrollTop=0;
  $("density-info").hidden=true;
  $("zoning-options").hidden=!["r","c","i"].includes(tool)||(shared&&!mine);
  $("auto-demolish-options").hidden=!["road","r","c","i","power","water","civic"].includes(tool)||(shared&&!mine);
  inspectedLotId = null;
  $("unit-toggle").hidden = true;
  drag = null;
  padRoad = null;
  lastPaint = "";
  for (const b of document.querySelectorAll("[data-tool]"))
    b.classList.toggle("active", b.dataset.tool === tool && (!b.dataset.category || b.dataset.category===civicCategory));
  for(const b of document.querySelectorAll('[data-construction-tool]'))b.setAttribute('aria-pressed',String(b.dataset.constructionTool===tool&&(tool!=='civic'||b.dataset.category===civicCategory)));
  $("construction-menu").syncZones?.(tool);
  revealSelectedConstructionCategory();
  $("road-options").hidden = tool !== "road" || (shared && !mine);
  $("building-options").hidden = !["power","water","civic"].includes(tool) || (shared && !mine);
  updateRotationControls();
  const [title, description, hint] = descriptions[tool];
  $("tool-title").textContent = title;
  $("tool-description").textContent = description;
  $("tool-hint").textContent = hint;
  if (tool === "road") updateRoadChoice();
  if (["power","water","civic"].includes(tool)) {populateCivicInventory();updateCivicChoice();}
  view?.showGhost(null);view?.showConstructionGrid(null);
  if (started) sound("select");
}
function updateRoadChoice() {
  const choice = BUILDABLE_ROADS.find(r => r.entry === roadEntry);
  nativePalettes?.syncRoads(roadEntry,roadAction,roadShape);
  $("road-type").value = String(roadEntry);
  $("road-action").value=roadAction;
  $('road-shape').value=roadShape;
  $("road-density").textContent=`Supports up to ${["no","low","medium","high"][roadDensity(city,{road:{sourceEntry:roadEntry}})]} density buildings.`;
  $("road-build-options").hidden=roadAction!=='build';
  if(tool==='road')$("auto-demolish-options").hidden=roadAction!=='build'||(shared&&!mine);
  if (tool === "road" && city) {
    if(roadAction!=='build'){
      $("tool-title").textContent=roadAction==='upgrade'?'Upgrade road':'Downgrade road';
      $("tool-description").textContent='Point at a city road to preview its original next type, then click to change it. The road and nearby lots stay in place.';
      $("tool-hint").textContent='Point at a city road · provisional cost-difference pricing';
      return;
    }
    $("tool-title").textContent = choice.name;
    $("tool-description").textContent = (roadShape==='curvy'?'Hold the mouse button and draw a winding path. Release to build the whole road. Escape or right-click cancels.':['circle','ellipse'].includes(roadShape)?'Drag to size the complete loop. The whole outline is previewed and charged together. Escape or right-click cancels.':['rectangle','square'].includes(roadShape)?'Drag between opposite corners. The whole outline is previewed and charged together. Escape or right-click cancels.':roadShape==='arc'?'Drag to set the starting direction, release, then move and click the endpoint. Join more arcs to make a winding road. Escape or right-click cancels.':descriptions.road[1]) + (roadEntry===0x6fb8287e?' Original tram tracks are included; streetcar operation is still in development.':'');
    $("tool-hint").textContent = `§${city.trafficRules.paths[roadEntry.toString(16)].unitCost} / metre · ${city.roadWidth({sourceEntry: roadEntry})} m wide`;
  }
}
function cycleRoadChoice(direction = 1) {
  if(roadAction!=='build'){cycleRoadAction(direction);return;}
  const index = BUILDABLE_ROADS.findIndex(r => r.entry === roadEntry);
  roadEntry = BUILDABLE_ROADS[(index + direction + BUILDABLE_ROADS.length) % BUILDABLE_ROADS.length].entry;
  updateRoadChoice();
}
function setRoadAction(next){
  if(!['build','upgrade','downgrade'].includes(next))return;
  roadAction=next;drag=null;padRoad=null;roadPreviewKey='';view?.showGhost(null);updateRoadChoice();
}
function cycleRoadAction(direction=1){const modes=['build','upgrade','downgrade'];setRoadAction(modes[(modes.indexOf(roadAction)+direction+modes.length)%modes.length]);}
$("road-action").onchange=()=>{setRoadAction($("road-action").value);if(started)sound('select');};
function setRoadShape(next){if(!['straight','curvy','arc','rectangle','square','circle','ellipse'].includes(next))return;roadAction='build';roadShape=next;drag=null;padRoad=null;constructionPreviewKey='';view?.showGhost(null);updateRoadChoice();}
$('road-shape').onchange=()=>{setRoadShape($('road-shape').value);if(started)sound('select');};
function changeRoadAt(point){
  if(shared&&!mine){toast('Claim this city before changing roads.');return;}
  const near=city.roadAt(point,2);
  if(!near){toast('Point at a city road.');return;}
  if(shared)sharedCommand({type:'road-change',roadId:near.road.id,direction:roadAction});
  else{const result=city.changeRoad(near.road.id,roadAction);toast(result.message);sound(result.ok?'select':'alert');view.sync(city);updateHud();}
  roadPreviewKey='';
}
for (const choice of BUILDABLE_ROADS) {
  const option = document.createElement("option");
  option.value = String(choice.entry); option.textContent = choice.name;
  $("road-type").append(option);
}
$("road-type").onchange = () => { roadEntry = Number($("road-type").value); updateRoadChoice(); };
const civicCategoryChoices=['Government','Health','Fire','Police','Education','Sewage','Waste Disposal','Mass Transit','Parks'];
const civicCategoryMemory=new Map();
const nativeSubcategoryMemory=new Map();
let civicCategory='Government';
function revealSelectedConstructionCategory(){
  const menu=$('construction-menu'),selected=menu.querySelector('[aria-pressed="true"]');
  if(!selected||menu.scrollWidth<=menu.clientWidth)return;
  const bounds=menu.getBoundingClientRect(),button=selected.getBoundingClientRect();
  if(button.left<bounds.left)menu.scrollLeft-=bounds.left-button.left+4;
  else if(button.right>bounds.right)menu.scrollLeft+=button.right-bounds.right+4;
}
function constructionService(){return {power:'Power',water:'Water'}[tool]??civicCategory;}
function currentNativeCategory(){const service=constructionService();return nativeServiceCategory(nativeMenus,service,nativeSubcategoryMemory.get(service));}
function constructionChoices(){const category=currentNativeCategory();if(category)return nativeCategoryAssets(nativeMenus,category,city?.catalog??[]);const choices=['power','water'].includes(tool)?city?.assets(tool)??[]:city?.assets('civic').filter(asset=>asset.buildGroup===civicCategory)??[];return [...choices].sort((a,b)=>(a.nativeMenuOrder??Number.MAX_SAFE_INTEGER)-(b.nativeMenuOrder??Number.MAX_SAFE_INTEGER));}
function constructionMemoryKey(){return constructionService()+':'+(currentNativeCategory()?.id??'');}
function selectNativeConstructionCategory(id){
 const service=constructionService();if((shared&&!mine)||!nativeMenus?.services[service]?.includes(id))return;
 civicCategoryMemory.set(constructionMemoryKey(),civicAssetId);nativeSubcategoryMemory.set(service,id);civicAssetId=undefined;drag=null;populateCivicInventory();updateCivicChoice();view?.showGhost(null);
}
function selectNativeConstructionAsset(id){
 if((shared&&!mine)||!constructionChoices().some(asset=>asset.id===id))return;
 civicAssetId=id;lastPaint='';updateCivicChoice();view?.showGhost(null);if(started)sound('select');
}
function publishConstructionPalette(){
 if(!nativeConstruction||!['power','water','civic'].includes(tool))return;
 const category=currentNativeCategory(),service=constructionService(),choices=constructionChoices();
 const entries=category?nativeCategoryItems(nativeMenus,category):choices.map(asset=>({id:asset.id,name:asset.name,asset:asset.id,icon:asset.thumbnail}));
 nativeConstruction.update({service,category:category?.id,categories:(nativeMenus?.services[service]??[]).map(id=>({id,name:nativeMenus.categories[id].name})),items:entries.map(entry=>{const asset=choices.find(asset=>asset.id===entry.asset);return{id:entry.id,asset:entry.asset,name:entry.name,enabled:!!asset,icon:entry.icon?new URL(assetUrl('./assets/'+entry.icon),location.href).href:null,cost:asset?city.constructionCost(asset):null};}),selected:civicAssetId??null,editable:!shared||mine,description:$('tool-description').textContent,hint:$('tool-hint').textContent});
}
function populateCivicInventory(){
  const choices=constructionChoices();
  const category=currentNativeCategory(),service=constructionService();
  let submenus=$('native-service-submenus');
  if(!submenus){submenus=document.createElement('div');submenus.id='native-service-submenus';submenus.setAttribute('role','group');$('building-options').prepend(submenus);}
  submenus.setAttribute('aria-label',service+' categories');submenus.replaceChildren();
  for(const id of nativeMenus?.services[service]??[]){const row=nativeMenus.categories[id],button=document.createElement('button');button.type='button';button.dataset.nativeSubcategory=id;button.textContent=row.name;button.setAttribute('aria-pressed',String(id===category?.id));button.onclick=()=>selectNativeConstructionCategory(id);submenus.append(button);}
  submenus.hidden=submenus.children.length<2;$('building-options').classList.toggle('has-native-submenus',!submenus.hidden);
  $('building-category-controls').hidden=tool!=='civic';
  const selector=$('building-type');selector.replaceChildren();
  for(const asset of choices){const option=document.createElement('option');option.value=asset.id;option.textContent=asset.name+' · §'+city.constructionCost(asset).toLocaleString();selector.append(option);}
  if(!choices.some(asset=>asset.id===civicAssetId))civicAssetId=choices.find(asset=>asset.id===civicCategoryMemory.get(constructionMemoryKey()))?.id??choices[0]?.id;
  selector.value=civicAssetId??'';$('building-category').value=civicCategory;
  $('tool-panel').scrollTop=0;
  $('building-previous').disabled=$('building-next').disabled=choices.length<2;
  const inventory=$('building-inventory');inventory.replaceChildren();
  const entries=category?nativeCategoryItems(nativeMenus,category):choices.map(asset=>({name:asset.name,asset:asset.id,icon:asset.thumbnail}));
  for(const entry of entries){
    const asset=choices.find(asset=>asset.id===entry.asset),button=document.createElement('button');button.type='button';button.dataset.nativeMenu=entry.id??'';
    button.disabled=!asset;if(asset)button.dataset.asset=asset.id;else button.title='This original building is not available yet';
    button.setAttribute('aria-label',entry.name+(asset?'':' — not available yet'));button.setAttribute('aria-pressed',String(!!asset&&asset.id===civicAssetId));
    const icon=entry.icon??asset?.thumbnail;
    if(icon){const image=document.createElement('img');image.src=assetUrl('./assets/'+icon);image.alt='';image.loading='lazy';button.append(image);}
    const label=document.createElement('span');label.textContent=entry.name+(asset?' · §'+city.constructionCost(asset).toLocaleString():' · Unavailable');button.append(label);
    button.onclick=()=>selectNativeConstructionAsset(asset.id);inventory.append(button);
  }
}
function setCivicCategory(category){
  if(!civicCategoryChoices.includes(category)||(shared&&!mine))return;
  civicCategoryMemory.set(constructionMemoryKey(),civicAssetId);civicCategory=category;
  populateCivicInventory();lastPaint='';updateCivicChoice();view?.showGhost(null);if(started)sound('select');
  for(const button of document.querySelectorAll('[data-category]')){const active=button.dataset.category===category&&tool==='civic';button.setAttribute('aria-pressed',String(active));button.classList.toggle('active',active);}
  revealSelectedConstructionCategory();
}
function cycleCivicCategory(direction=1){setCivicCategory(civicCategoryChoices[(civicCategoryChoices.indexOf(civicCategory)+direction+civicCategoryChoices.length)%civicCategoryChoices.length]);}
$('building-category').onchange=()=>setCivicCategory($('building-category').value);
$('category-previous').onclick=()=>cycleCivicCategory(-1);
$('category-next').onclick=()=>cycleCivicCategory(1);
function chooseDensityRoad(level){setTool('road');setRoadAction('build');roadEntry=[0,STREET_ENTRY,0x22a85851,0xf8900236][level];updateRoadChoice();}
for(const button of document.querySelectorAll('[data-density-road]'))button.onclick=()=>chooseDensityRoad(Number(button.dataset.densityRoad));
function openRoadUpgrade(){setTool('road');setRoadAction('upgrade');}
$('zone-upgrade-road').onclick=openRoadUpgrade;
$('density-upgrade-road').onclick=openRoadUpgrade;
function civicAsset(){return constructionChoices().find(asset=>asset.id===civicAssetId);}
function updateRotationControls(){
  $("placement-rotation").hidden=!["power","water","civic"].includes(tool)||(shared&&!mine);
  const degrees=((Math.round(rotation/(Math.PI/2))%4+4)%4)*90;
  $("rotation-value").textContent=`+${degrees}°`;
}
function setPlacementRotation(next){
  if(!["power","water","civic"].includes(tool)||(shared&&!mine))return;
  rotation=next;updateRotationControls();view?.showGhost(null);if(started)sound('select');
}
function rotatePlacement(direction){setPlacementRotation(rotation+direction*Math.PI/2);}
$("rotate-left").onclick=()=>rotatePlacement(1);
$("rotate-right").onclick=()=>rotatePlacement(-1);
$("rotate-reset").onclick=()=>setPlacementRotation(0);
$("building-previous").onclick=()=>cycleCivicChoice(-1);
$("building-next").onclick=()=>cycleCivicChoice(1);
function civicHint(asset){return `§${city.constructionCost(asset).toLocaleString()} construction · §${city.constructionUnits(asset).reduce((sum,unit)=>sum+(unit.props['09ae19d7']??0),0).toLocaleString()} / hour`;}
function updateCivicChoice(){
  for(const button of document.querySelectorAll('#building-inventory [data-asset]'))button.setAttribute('aria-pressed',String(button.dataset.asset===civicAssetId));
  const asset=civicAsset();if(!asset){civicReady=false;civicChoiceSequence++;$('tool-title').textContent=currentNativeCategory()?.name??constructionService();$('tool-description').textContent='No buildings in this category are available yet.';$('tool-hint').textContent='Choose another category.';publishConstructionPalette();return;}
  $("building-type").value=asset.id;
  civicCategoryMemory.set(constructionMemoryKey(),asset.id);
  $("tool-title").textContent=asset.name;
  $("tool-description").textContent=tool==='power'||tool==='water'
    ? 'Connect to a road. Includes its original starter module. Supply totals are provisional; fuel and distribution are still in development.'
    : ['Sewage','Waste Disposal'].includes(asset.buildGroup)
    ? 'Place beside a road. Original starter modules are included. Sewage treatment and waste collection simulation are still in development.'
    : asset.buildGroup==='Parks'
    ? 'Place this original park beside a road. Visitor and land-value effects are still in development.'
    : asset.buildGroup==='Mass Transit'
    ? 'Place beside a road. Original starter modules are included. Bus dispatch, passenger journeys and moving traffic are still in development.'
    : 'Place this original civic building beside a road. Service vehicles, coverage and progression are still in development.';
  const thumbnail=$("building-thumbnail");thumbnail.hidden=!asset.thumbnail;
  if(asset.thumbnail)thumbnail.src=assetUrl('./assets/'+asset.thumbnail);
  const sequence=++civicChoiceSequence;civicReady=false;
  $("tool-hint").textContent='Loading building…';
  publishConstructionPalette();
  if(!view?.assetsReady)return;
  void view.prepareAsset(asset).then(()=>{
    if(sequence!==civicChoiceSequence||!['power','water','civic'].includes(tool))return;
    civicReady=true;$("tool-hint").textContent=civicHint(asset);publishConstructionPalette();
  }).catch(error=>{if(sequence===civicChoiceSequence){$("tool-hint").textContent='This building could not load.';publishConstructionPalette();toast(error.message);}});
}
function cycleCivicChoice(direction=1){
  const choices=constructionChoices();if(!choices.length)return;
  const index=choices.findIndex(asset=>asset.id===civicAssetId);
  civicAssetId=choices[(index+direction+choices.length)%choices.length].id;
  lastPaint='';updateCivicChoice();view?.showGhost(null);if(started)sound('select');
}
$("building-type").onchange=()=>{civicAssetId=$("building-type").value;lastPaint='';updateCivicChoice();if(started)sound('select');};
function setMapOverlay(mode) {
  view?.setOverlay(mode).catch(error => toast(error.message));
  $("map-overlay").value = String(mode);
  const wind = view?.ground.material.userData.initialWind;
  $("wind-summary").hidden = mode !== 8 || !wind;
  $("wind-summary").textContent = wind
    ? `Starting wind: ${wind.speed} · Direction: ${wind.direction}°`
    : "";
  $("map-legend").hidden = mode === 0;
  $("map-legend").querySelector("small").textContent = mode === 8
    ? "Original wind field, not wind speed. Starting conditions only."
    : mode >= 4 ? "Original starting field, scaled to this city’s maximum. Depletion is not yet simulated."
    : "Original terrain field. Starting conditions; consumption is not reflected.";
  $("map-legend").style.setProperty("--map-color", (RESOURCE_MAPS[mode]?.color || ["", "#168dff", "#ffa321", "#26e64d"][mode]));
}
function cycleMapOverlay(direction = 1) {
  setMapOverlay((Number($("map-overlay").value) + direction + MAP_MODE_COUNT) % MAP_MODE_COUNT);
}
$("map-overlay").onchange = () => setMapOverlay(Number($("map-overlay").value));
function inspect(point) {
  inspectedLotId=null;inspectedRoadId=null;nativeInspectionKey='';nativeInspector?.close();
  $("unit-toggle").hidden=true;
  const l = city.lotAt(point);
  if (!l) {
    setTool("inspect");
    const near = city.roadAt(point,2);
    if (near) {
      inspectedRoadId=near.road.id;
      nativePalettes?.showInspection();
      const profile = roadProfile(city.roadTypes, near.road),
        lanes = laneTable(city.trafficRules, near.road);
      $("tool-title").textContent = profile?.name || "City road";
      $("tool-description").textContent =
        `${lanes?.lanesPerDirection ?? 1} car lane${lanes?.lanesPerDirection === 1 ? "" : "s"} each way · ${city.roadWidth(near.road)} m wide`;
      $("tool-hint").textContent = city.connectedRoads().has(near.road.id)
        ? "Connected to the regional entrance"
        : "No regional road connection";
      publishNativeInspection();
    }
    return;
  }
  inspectedLotId=l.id;
  nativePalettes?.showInspection();
  const a = city.asset(l);
  $("unit-toggle").hidden=!city.canToggle(l);
  $("unit-toggle").disabled=shared&&!mine;
  if(city.canToggle(l)&&(!shared||mine))void preloadUtilitySounds();
  $("unit-toggle").textContent=city.unitIsOpen(l)?"Shut down · O / controller X":"Reopen · O / controller X";
  $("unit-toggle").setAttribute("aria-pressed",String(!city.unitIsOpen(l)));
  $("tool-title").textContent = {
    r: "Residential building",
    c: "Commercial building",
    i: "Industrial building",
  }[l.category]??a.name;
  $("tool-description").textContent = !l.grown
    ? "Zoned land. Waiting for development."
    : `${city.canToggle(l)&&!city.unitIsOpen(l)?"Shut down · ":""}${l.connected ? "Road connected" : "No regional road connection"} · ${l.powered ? "Power supplied" : "No power"} · ${l.watered ? "Water supplied" : "No water"}`;
  $("density-info").hidden=!["r","c","i"].includes(l.category);
  updateDensityInfo();
  $("tool-hint").textContent =
    l.category === "r"
      ? `${Math.floor((a.props["0a7917cb"] || 0) * l.occupancy)} / ${a.props["0a7917cb"] || 0} residents · Worker capacity ${residentialRoles(a).workers}`
      : `${Math.floor(city.jobSlots(l).open)} open / ${Math.floor(city.jobSlots(l).capacity)} estimated job slots · ${(a.displayName||a.name).replaceAll("_", " ")}`;
  publishNativeInspection();
}
function publishNativeInspection(){
  if(!nativeInspector)return;
  const editable=(!shared||mine)&&!pendingCommand;
  const lot=city.lots.find(l=>l.id===inspectedLotId),road=city.roads.find(r=>r.id===inspectedRoadId);
  const state=lot?buildingInspectionState(city,lot,editable):road?roadInspectionState(city,road,editable):null;
  if(!state){nativeInspector.close();nativeInspectionKey='';return;}
  const key=JSON.stringify([lot?'building':'road',state]);
  if(key===nativeInspectionKey)return;
  nativeInspectionKey=key;
  if(lot)nativeInspector.showBuilding(state);else nativeInspector.showRoad(state);
}
function inspectRoadAction(id,direction){
  if(tool!=='inspect'||id!==inspectedRoadId||(shared&&(!mine||pendingCommand)))return;
  if(shared)sharedCommand({type:'road-change',roadId:id,direction});
  else{const result=city.changeRoad(id,direction);toast(result.message);sound(result.ok?'select':'alert');view.sync(city);updateHud();}
  publishNativeInspection();
}
$("unit-toggle").onclick=()=>{
  const lot=city.lots.find(l=>l.id===inspectedLotId);
  if(!lot||!city.canToggle(lot)||(shared&&!mine))return;
  if(shared)sharedCommand({type:"toggle",lotId:lot.id});
  else{const result=city.toggleUnit(lot.id);toast(result.message);if(result.ok)void utilitySound(city.unitIsOpen(lot));else sound("alert");view.sync(city);updateHud();}
  inspect(lot);
};
$('construction-grid').checked=gridEnabled;
$('construction-grid').onchange=()=>{gridEnabled=$('construction-grid').checked;localStorage.setItem('simcity-construction-grid',String(gridEnabled));if(!gridEnabled)view?.showConstructionGrid(null);};
$('auto-demolish').checked=autoDemolish;
$('auto-demolish').onchange=()=>{autoDemolish=$('auto-demolish').checked;localStorage.setItem('simcity-auto-demolish',String(autoDemolish));constructionPreviewKey='';lastPaint='';view?.showGhost(null);};
function freeformAnchors(point){
 const anchors=(drag?.anchors??[]).map(p=>[...p]);
 if(point)appendFreeformAnchor(anchors,[point.x,point.y,city.terrain?.height(point.x,point.y)??0]);
 return anchors.map(p=>({x:p[0],y:p[1]}));
}
function constructionPlan(point){
 const shape=currentRoadShape();
 const key=JSON.stringify([point.x.toFixed(2),point.y.toFixed(2),tool,rotation,civicAssetId,roadEntry,shape,drag?.x,drag?.y,drag?.handle,drag?.anchorRevision,city.revision,city.cash,autoDemolish]);
 if(key!==constructionPreviewKey){constructionPreviewKey=key;constructionPreviewPlan=tool==='road'?(shape==='curvy'?city.roadFreeformPlan(freeformAnchors(point),roadEntry,autoDemolish):['circle','ellipse'].includes(shape)?city.roadCirclePlan(drag,point,roadEntry,autoDemolish,shape==='circle',1):['rectangle','square'].includes(shape)?city.roadRectanglePlan(drag,point,roadEntry,autoDemolish,shape==='square'):shape==='arc'&&drag?.handle?city.roadArcPlan(drag,drag.handle,point,roadEntry,autoDemolish):city.roadPlan(drag,point,roadEntry,autoDemolish)):city.placementPlan(city.parcel(point,tool,rotation,['power','water','civic'].includes(tool)?civicAssetId:undefined,true,['r','c','i'].includes(tool)?1:city.varietyPolicy),autoDemolish);}
 return constructionPreviewPlan;
}
function act(point) {
  if (!point || !started) return;
  if(['power','water','civic'].includes(tool)&&!civicReady){toast(civicAsset()?'Wait for the building to finish loading.':'Choose an available building.');return;}
  let result;
  if (tool === "inspect") {
    inspect(point);
    return;
  }
  if (shared) {
    if (tool === "bulldoze") void sharedCommand({ type: "bulldoze", point });
    else if (tool !== "road") {
      const lot = city.parcel(point, tool, rotation,['power','water','civic'].includes(tool)?civicAssetId:undefined,true,['r','c','i'].includes(tool)?1:city.varietyPolicy),
        token = lot ? `${lot.x},${lot.y},${tool}${tool==='civic'?','+lot.asset:''}` : "";
      if (token === lastPaint) return;
      lastPaint = token;
      void sharedCommand({
        type: "plop",
        point,
        category: tool,
        autoDemolish,
        alignRoad:true,
        ...(['r','c','i'].includes(tool)?{varietyPolicy:1}:{}),
        ...(['power','water','civic'].includes(tool)?{asset:civicAssetId}:{}),
        rotation: ((rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
      });
    }
    return;
  }
  if (tool === "bulldoze") result = city.bulldoze(point);
  else if (tool !== "road") {
    const lot = city.parcel(point, tool, rotation,['power','water','civic'].includes(tool)?civicAssetId:undefined,true,['r','c','i'].includes(tool)?1:city.varietyPolicy);
    const token = lot ? `${lot.x},${lot.y},${tool}${tool==='civic'?','+lot.asset:''}` : "";
    if (token === lastPaint) return;
    lastPaint = token;
    result = city.plop(point, tool, rotation,['power','water','civic'].includes(tool)?civicAssetId:undefined,autoDemolish,true,['r','c','i'].includes(tool)?1:city.varietyPolicy);
  }
  if (result) {
    toast(result.message);
    sound(result.ok ? "select" : "alert");
    view.sync(city);
    updateHud();
  }
}
function beginRoad(point) {
  drag = { x: point.x, y: point.y,...(roadShape==='curvy'?{anchors:[[point.x,point.y,city.terrain?.height(point.x,point.y)??0].map(Math.fround)],anchorRevision:0}:{}) };
}
function finishRoad(point) {
  const shape=currentRoadShape();
  if (!drag || !point) return;
  if(shape==='arc'&&!drag.handle){
    if(Math.hypot(point.x-drag.x,point.y-drag.y)<4){toast('Drag farther to set the starting direction.');drag=null;padRoad=null;view.showGhost(null);return false;}
    drag.handle={x:point.x,y:point.y};constructionPreviewKey='';toast('Move to shape the arc, then click its endpoint.');return true;
  }
  if (shared) {
    void sharedCommand({ type: shape==='curvy'?'road-freeform':['circle','ellipse'].includes(shape)?'road-circle':['rectangle','square'].includes(shape)?'road-rectangle':shape==='arc'?'road-arc':'road', a: {x:drag.x,y:drag.y}, b: {x:point.x,y:point.y}, ...(shape==='arc'?{handle:drag.handle}:{}),...(shape==='curvy'?{anchors:freeformAnchors(point)}:{}),...(['circle','ellipse'].includes(shape)?{constrain:shape==='circle',drawingPolicy:1}:{}),...(['rectangle','square'].includes(shape)?{square:shape==='square'}:{}),sourceEntry: roadEntry,autoDemolish });
    drag = null;
    padRoad = null;
    view.showGhost(null);
    return;
  }
  const result = shape==='curvy'?city.roadFreeform(freeformAnchors(point),roadEntry,autoDemolish):['circle','ellipse'].includes(shape)?city.roadCircle(drag,point,roadEntry,autoDemolish,shape==='circle',1):['rectangle','square'].includes(shape)?city.roadRectangle(drag,point,roadEntry,autoDemolish,shape==='square'):shape==='arc'?city.roadArc(drag,drag.handle,point,roadEntry,autoDemolish):city.road(drag, point, roadEntry,autoDemolish);
  toast(result.message);
  sound(result.ok ? "select" : "alert");
  drag = null;
  padRoad = null;
  view.showGhost(null);
  view.sync(city);
  updateHud();
}
const canvas = $("city");
canvas.addEventListener('pointerenter',()=>{mouseOverCanvas=true;});
canvas.addEventListener('pointerleave',()=>{mouseOverCanvas=false;view?.showGhost(null);});
canvas.addEventListener("pointerdown", (e) => {
  roadShiftConstrain=e.shiftKey;
  if (e.button !== 0 || !started || $("help-dialog").open) return;
  canvas.setPointerCapture(e.pointerId);
  const point = view.worldAt(e.clientX, e.clientY);
  if (!point) return;
  lastPaint = "";
  if (tool === "road") {if(roadAction==='build'){if(roadShape==='arc'&&drag?.handle)finishRoad(point);else beginRoad(point);}else changeRoadAt(point);}
  else {
    drag = ['r','c','i','bulldoze'].includes(tool)?{painting:true}:null;
    act(point);
  }
});
canvas.addEventListener("pointermove", (e) => {
  roadShiftConstrain=e.shiftKey;
  mouse = { x: e.clientX, y: e.clientY };
  if(tool==='road'&&roadShape==='curvy'&&drag?.anchors&&e.buttons===1){
    const point=view.worldAt(e.clientX,e.clientY);
    if(point&&drag.anchors.length<1024&&appendFreeformAnchor(drag.anchors,[point.x,point.y,city.terrain?.height(point.x,point.y)??0]))drag.anchorRevision++;
  }
  if (drag?.painting && e.buttons === 1)
    act(view.worldAt(e.clientX, e.clientY));
});
canvas.addEventListener("pointerup", (e) => {
  roadShiftConstrain=e.shiftKey;
  if (e.button === 0 && drag) {
    const retained=tool === "road"&&finishRoad(view.worldAt(e.clientX, e.clientY));
    if(!retained)drag = null;
    lastPaint = "";
  }
});
canvas.addEventListener("pointercancel", () => {
  drag = null;
  lastPaint = "";
});
canvas.addEventListener("contextmenu", (e) => {e.preventDefault();if(tool==='road'&&drag){drag=null;padRoad=null;view.showGhost(null);updateRoadChoice();}});
window.addEventListener("keydown", (e) => {
  if($("reset-dialog").open)return;
  if (e.target.isContentEditable||["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)||
      (e.target.tagName==='BUTTON'&&['Space','Enter'].includes(e.code))) return;
  roadShiftConstrain=e.shiftKey;
  if(started&&!$('help-dialog').open){
    const intent=nativeShortcut(e,{roadMenu:tool==='road'});
    if(intent){
      e.preventDefault();keys.delete(e.code);if(e.repeat)return;
      if(intent.type==='tool'){if(!shared||mine)setTool(intent.tool);}
      else if(intent.type==='category'){if(!shared||mine){setTool('civic');setCivicCategory(intent.category);}}
      else if(intent.type==='speed')setSpeed(intent.speed);
      else if(intent.type==='pause')togglePause();
      else if(intent.type==='budget')showCityOptions();
      else if(intent.type==='shape'){if(!shared||mine){setRoadAction('build');setRoadShape(intent.shape);}}
      else if(intent.type==='upgrade'){if(!shared||mine)setRoadAction(roadAction==='upgrade'?'build':'upgrade');}
      return;
    }
  }
  if(started&&tool==='civic'&&!$('help-dialog').open&&['BracketLeft','BracketRight'].includes(e.code)){
    e.preventDefault();if(!e.repeat)cycleCivicCategory(e.code==='BracketRight'?1:-1);return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat) return;
    if (started) togglePause();
    return;
  }
  if(e.code==="KeyO"&&!e.repeat&&!$("help-dialog").open&&started&&tool==="inspect"&&!$("unit-toggle").hidden&&!$("unit-toggle").disabled){$("unit-toggle").click();return;}
  keys.add(e.code);
  if (e.key === "Escape") setTool("inspect");
  if(e.code==='KeyV'&&!e.repeat&&started&&tool==='road')setRoadShape(['straight','curvy','arc','rectangle','square','circle','ellipse'][(['straight','curvy','arc','rectangle','square','circle','ellipse'].indexOf(roadShape)+1)%7]);
  if(e.code==="KeyG"&&!e.repeat&&started&&["road","r","c","i","power","water","civic"].includes(tool))$("construction-grid").click();
  if (e.code === "KeyM") cycleMapOverlay();
  if (e.code === "KeyQ") { if (tool === "road") cycleRoadChoice(); else if(['power','water','civic'].includes(tool))cycleCivicChoice(-1); else rotatePlacement(1); }
  if (e.code === "KeyE") { if (tool === "road") cycleRoadChoice(-1); else if(['power','water','civic'].includes(tool))cycleCivicChoice(); else rotatePlacement(-1); }
  if (e.code === "KeyR"&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    if(tool==='civic')rotatePlacement(1);
    else{const next=e.shiftKey?'downgrade':tool==='road'&&roadAction!=='build'?'build':'upgrade';setTool('road');setRoadAction(next);}
  }
});
window.addEventListener("keyup", (e) => {keys.delete(e.code);roadShiftConstrain=e.shiftKey;});
window.addEventListener("blur", () => {
  keys.clear();
  roadShiftConstrain=false;
  drag = null;
});
for (const b of document.querySelectorAll("[data-tool]"))
  b.onclick = () => setTool(b.dataset.tool);
function speedCityKey(){return selectedRegion+':'+selectedSite;}
function syncSpeedControls(){
  for(const button of document.querySelectorAll('[data-speed]'))button.classList.toggle('active',Number(button.dataset.speed)===city.speed);
  nativeSpeedPanel?.sync(city.speed,{editable:!shared||mine,cityKey:speedCityKey()});
}
function togglePause(){setSpeed(nativeSpeedPanel?.pauseValue(city.speed,speedCityKey())??(city.speed?0:1));}
function setSpeed(speed) {
  if (shared) {
    if (!mine) {
      toast("Only the city owner can change its speed.");
      return;
    }
    void sharedCommand({ type: "speed", value: speed });
    return;
  }
  city.speed = speed;
  syncSpeedControls();
  sound("select");
}
for (const b of document.querySelectorAll("[data-speed]"))
  b.onclick = () => setSpeed(Number(b.dataset.speed));
$("play").onclick = async (event) => {
  if(openingSite)return;
  if (shared) {
    previewMode = event?.currentTarget?.id === "preview";
    $('loading-error').textContent='';
    openingSite = true;
    $("region-select").disabled = $("region-site").disabled = true;
    void unlockAudio().then(() => sound("select"));
    $("play").disabled = true;
    $("preview").disabled = true;
    try {
      await cityLoading('Opening city and restoring your guest session…');
      if(!regionClient.online){await regionClient.start();rememberConnection();}
      selectedSite = Number($("region-site").value);
      await acquireCityLock(selectedRegion,selectedSite);
      regionClient.watch(selectedRegion, selectedSite, true);
      await cityLoading('Loading original buildings and textures…');
      try{await (modelsReady ??= view.load());}catch(error){modelsReady=null;throw error;}
      await cityLoading('Loading city and checking saved progress…');
      const before = await regionClient.city(selectedRegion, selectedSite);
      if (!before.claimed && !previewMode) {
        const claim = await regionClient.claim(selectedRegion, selectedSite);
        if (!claim.ok)
          throw Error("Someone just claimed this site. Choose another city.");
      }
      draft = [];
      retryBatch = null;retryBatchState=null;offlinePending=false;recoveryConflict=false;
      await refreshCity();
      lastSave = performance.now();
    } catch (error) {
      releaseCityLock?.();releaseCityLock=null;
      openingSite = false;
      $('loading-error').textContent=error.message;
      toast(error.message);
      await regionChoices().catch((error) => toast(error.message));
      $("play").disabled = false;
      $("preview").disabled = false;
      $("region-select").disabled = $("region-site").disabled = false;
      finishCityLoading();
      $('loading-error').scrollIntoView({block:'nearest'});
      return;
    }
    openingSite = false;
    $("play").disabled = false;
    $("preview").disabled = false;
    $("region-select").disabled = $("region-site").disabled = false;
  }
  started = true;
  if(offlinePending&&regionClient.online)void reconnectCity();
  view.setActive(true);
  $("start").hidden = true;
  $("start").style.display = "none";
  view.sync(city);view.dirty=true;view.render(performance.now());
  finishCityLoading();
  toast(
    shared && !mine
      ? "Visiting city. Return to Region to claim an available site."
      : city.roads.some(road=>!road.gateway)?"City ready.":"Draw your first road from the regional entrance.",
  );
  if (!shared) void unlockAudio().then(() => sound("select"));
};
$("preview").onclick = $("play").onclick;
$("mute").onclick = () => {
  audio.enabled = !audio.enabled;
  $("mute").textContent = audio.enabled ? "Sound on" : "Sound off";
  $("mute").setAttribute("aria-pressed", String(!audio.enabled));
  if (audio.enabled) {
    void unlockAudio();
    sound("select");
  }
};
$("volume").oninput = (e) => {
  audio.volume = Number(e.target.value) / 100;
};
$("help").onclick = () => {
  $("help-dialog").showModal();
  $("help-heading").focus({ preventScroll: true });
  $("help-dialog").scrollTop = 0;
  keys.clear();
  roadShiftConstrain=false;
  drag = null;
};
$("close-help").onclick = () => $("help-dialog").close();
$("tax").oninput = (e) => {
  if (shared) {
    void sharedCommand({ type: "tax", value: Number(e.target.value) });
    return;
  }
  if (city) {
    city.tax = Number(e.target.value);
    city.recompute();
    $("tax-value").textContent = `${city.tax}%`;
    updateHud();
  }
};
$("save").onclick = () => {
  if (shared) {
    void saveRegion();
    return;
  }
  try {
    localStorage.setItem("simcity2013-native-city", city.serialize());
    toast("City saved in this browser.");
    sound("select");
  } catch {
    toast("This browser could not save the city.");
  }
};
$("load").onclick = () => {
  if (shared) {
    if (saveFlight) {
      toast("Wait for the current save to finish.");
      return;
    }
    if (
      draft.length &&
      !confirm(
        "Leave this city? Pending changes stay cached in this browser and resume when you reopen it. Choose Cancel to keep building now.",
      )
    )
      return;
    draft = [];
    retryBatch = null;retryBatchState=null;offlinePending=false;recoveryConflict=false;
    regionClient.watch(null, null);
    releaseCityLock?.();releaseCityLock=null;
    started = false;
    view.setActive(false);
    drag = null;
    padRoad = null;
    $("start").hidden = false;
    $("start").style.display = "";
    void regionChoices(true).catch((error) => toast(error.message));
    return;
  }
  try {
    const save =
      localStorage.getItem("simcity2013-native-city") ||
      localStorage.getItem("simcity2013-native-autosave");
    if (!save) {
      toast("No saved city in this browser yet.");
      return;
    }
    city.restore(save);
    syncSpeedControls();
    view.sync(city);
    $("tax").value = city.tax;
    $("tax-value").textContent = `${city.tax}%`;
    toast("Saved city restored.");
    sound("select");
    updateHud();
  } catch (e) {
    toast(e.message);
  }
};
document.addEventListener("visibilitychange", () => {
  if (!shared || !regionClient) return;
  if (document.hidden){persistRecovery(true);regionClient.watch(null, null, true);}
  else {
    regionClient.watch(
      started ? selectedRegion : null,
      started ? selectedSite : null,
      true,
    );
    if (started) void refreshCity().catch((error) => toast(error.message));
    else void regionChoices().catch((error) => toast(error.message));
  }
});
async function acquireCityLock(region,uid){
  const key=`simcity-city:${backendBase.href}:${regionClient.identity}:${region}:${uid}`;
  if(lockedCity===key)return;
  releaseCityLock?.();releaseCityLock=null;
  if(!navigator.locks)throw Error('This browser cannot coordinate recovery between tabs. Use an up-to-date browser.');
  const acquired=await new Promise((resolve,reject)=>{
    navigator.locks.request(key,{ifAvailable:true},async lock=>{
      if(!lock){resolve(false);return;}
      lockedCity=key;resolve(true);await new Promise(release=>releaseCityLock=release);if(lockedCity===key)lockedCity=null;
    }).catch(reject);
  });
  if(!acquired)throw Error('This city is already open in another tab. Return to Region or close that tab before opening it here.');
}
function rememberConnection(){
  if(!regionClient.identity)return;
  savedConnection={identity:regionClient.identity,...(regionClient.token?{token:regionClient.token}:{})};
  localStorage.setItem(connectionKey,JSON.stringify(savedConnection));
  if(regionClient.displayName)$('display-name').value=regionClient.displayName;
}
function persistRecovery(force=false){
  if(!regionClient?.cache?.identity||!selectedSite)return;
  const nativeFrame=typeof city.nativeTraffic?.advanceFrame==='function';
  if(nativeFrame&&!force&&performance.now()-lastRecoveryWrite<2000)return;
  try{
    if(draft.length)regionClient.cache.write('draft',{revision:serverRevision,draft,offlinePending,maintenancePolicy:city.maintenancePolicy,...(nativeFrame?{state:JSON.parse(city.serialize())}:{})},selectedRegion,selectedSite);
    else regionClient.cache.remove('draft',selectedRegion,selectedSite);
    lastRecoveryWrite=performance.now();
  }catch(error){$('connection-status').textContent='Browser recovery storage is full or unavailable. Keep this tab open and export pending work.';$('export-recovery').hidden=false;}
}
function updateConnectionStatus(){
  if(!regionClient){$('connection-panel').hidden=!shared;return;}
  $('connection-status').textContent=regionClient.lastError?.status===401?'This guest session is unavailable. Cached work is retained under its original identity; use your previous guest identity to reconnect.':regionClient.connectionState==='checking'?'Checking the region connection. Cached cities are ready to play.':recoveryConflict?'Cloud city changed or edit access was revoked. Offline work is retained; it will not overwrite the cloud. Export pending work or reopen after resolving the conflict.':!regionClient.online?'Region service unavailable. Cached cities remain playable; pending work stays in this browser and syncs on reconnection.':offlinePending?'Connected. Pending offline work is ready to sync.':'Online region connected. Save manually or enable 5-minute autosave.';
  $('connect-online').hidden=!independentFrontend;
  $('retry-online').hidden=regionClient.online&&!offlinePending&&!recoveryConflict;
  $('retry-online').disabled=regionClient.connectionState==='checking';
  $('connection-panel').hidden=regionClient.online&&!offlinePending&&!recoveryConflict;
  if($('native-export-pending'))$('native-export-pending').disabled=!draft.length;
  $('export-recovery').hidden=!draft.length;$('discard-recovery').hidden=!recoveryConflict;
}
async function reconnectCity(){
  if(reconnectFlight||saveFlight||openingSite)return;reconnectFlight=true;
  try{
    if(!regionClient.online){await regionClient.start();rememberConnection();}
    if(!regionClient.online)return;
    if(!started){await regionChoices(true);return;}
    if(!offlinePending||!mine||!draft.length)return;
    // Idempotent in-flight batches must be retried first: they may already have
    // reached the server before its response was lost.
    if(!retryBatch){
      const remote=await regionClient.request(regionClient.path(selectedRegion,selectedSite));
      if(!(remote.mine||remote.editable)||remote.revision!==serverRevision){recoveryConflict=true;updateConnectionStatus();return;}
    }
    const hadRetry=!!retryBatch;
    await saveRegion();
    if(hadRetry&&regionClient.online&&!recoveryConflict&&draft.length)await saveRegion();
  }catch(error){persistRecovery();updateConnectionStatus();}
  finally{reconnectFlight=false;}
}
$('save-name').onclick=async()=>{try{const result=await regionClient.request('profile',{displayName:$('display-name').value});regionClient.displayName=result.displayName;toast('Display name saved. Ownership is unchanged.');if(!started)await regionChoices(true);}catch(error){toast(error.message);}};
$('city-permission').onclick=async()=>{
  if(!ownsCity||saveFlight||openingSite)return;
  if(!regionClient.online){toast('Reconnect before changing city permissions.');return;}
  if(draft.length){toast('Pause and Save city before changing permissions.');return;}
  const button=$('city-permission');button.disabled=true;
  try{
    const result=await regionClient.request(regionClient.path(selectedRegion,selectedSite)+'/permissions',{revision:serverRevision,id:crypto.randomUUID(),protected:button.dataset.protected!=='true'});
    if(!result.ok)throw Error(result.code||'Permission change rejected');
    serverRevision=result.revision;button.dataset.protected=String(result.protected);button.textContent=result.protected?'Protected 🔒':'Open 🔓';
    const cached=regionClient.cache?.read('city',selectedRegion,selectedSite);if(cached)regionClient.cache.write('city',{...cached,revision:serverRevision,protected:result.protected},selectedRegion,selectedSite);
    toast(result.protected?'Protected: only the owner can edit or reset this city.':'Open: other players can edit or reset this city. Ownership is unchanged.');
  }catch(error){toast(error.message);}finally{button.disabled=false;}
};
$('discard-recovery').onclick=async()=>{
  if(!recoveryConflict||!confirm('Discard this browser’s pending changes and load the cloud city? Export pending work first if you want to keep a copy.'))return;
  const cached=regionClient.cache?.read('city',selectedRegion,selectedSite);if(cached)regionClient.cache.commit(selectedRegion,selectedSite,cached,null);
  draft=[];retryBatch=null;retryBatchState=null;offlinePending=false;recoveryConflict=false;
  regionClient.snapshots.delete(regionClient.path(selectedRegion,selectedSite));
  openingSite=true;try{await refreshCity();}catch(error){toast(error.message);}finally{openingSite=false;}
};
$('retry-online').onclick=()=>{void reconnectCity();};
window.addEventListener('online',()=>{void reconnectCity();});
$('export-recovery').onclick=()=>{
  const recovery={format:1,region:selectedRegion,uid:selectedSite,revision:serverRevision,base:regionClient.cache?.read('city',selectedRegion,selectedSite),draft,retryBatch,state:JSON.parse(city.serialize())};
  const url=URL.createObjectURL(new Blob([JSON.stringify(recovery)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`simcity-recovery-${selectedRegion}-${selectedSite}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('connect-online').onclick=()=>{
  if(started){toast('Return to Region before changing guest identity.');return;}
  const nonce=crypto.randomUUID(),url=new URL('connect.html',backendBase);url.searchParams.set('nonce',nonce);
  const popup=window.open(url,'simcity-online-link','popup,width=600,height=500');
  if(!popup){toast('Allow the connection window to connect your existing online cities.');return;}
  const receive=async event=>{
    if(event.origin!==backendBase.origin||event.source!==popup||event.data?.type!=='simcity-session'||event.data.nonce!==nonce||typeof event.data.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(event.data.token))return;
    window.removeEventListener('message',receive);popup.close();
    if(started||draft.length){toast('Return to Region and save or export pending work before connecting another identity.');return;}
    if(regionClient.startFlight)await regionClient.startFlight.catch(()=>{});
    if(started||draft.length){toast('Return to Region before changing guest identity.');return;}
    regionClient.token=event.data.token;regionClient.identity=undefined;if(regionClient.cache)regionClient.cache.identity=undefined;regionClient.regionCache=null;regionClient.snapshots.clear();regionClient.stopped=false;
    try{await regionClient.start();rememberConnection();await regionChoices(true);updateConnectionStatus();}catch(error){toast(error.message);}
  };
  window.addEventListener('message',receive);setTimeout(()=>window.removeEventListener('message',receive),120000);
};
function updateDensityInfo(){
  const lot=city?.lots.find(l=>l.id===inspectedLotId);if(!lot||!['r','c','i'].includes(lot.category)){$('density-info').hidden=true;return;}
  const status=city.densityStatus(lot),names=['No growth','Low','Medium','High'];$('density-info').hidden=false;
  const text=`${names[status.density]} density · Road allows ${names[status.limit].toLowerCase()} · ${status.density===3?'Maximum density':(status.paused?'Growth paused · '+status.reason:status.progress+'% toward next stage · '+status.reason)}`;
  if($('density-summary').textContent!==text)$('density-summary').textContent=text;$('density-progress').value=status.progress;
  $('density-upgrade-road').hidden=(shared&&!mine)||status.limit>=3;
}
function updateHud() {
  const trafficStatus=$('traffic-status'),pendingRoads=city.nativeTraffic?.carWorld?.roadChangesPending===true;
  trafficStatus.hidden=!started||!pendingRoads;
  if(pendingRoads)trafficStatus.textContent='Road changes are saved locally. Traffic will use the updated roads when current trips finish.';
  updateDensityInfo();
  publishNativeInspection();
  const utility=city?.lots.find(l=>l.id===inspectedLotId);
  if(utility&&city.canToggle(utility)){
    const note=document.querySelector('.unit-toggle-note'),text=city.maintenancePolicy===1?`Maintenance: §${city.maintenanceCost(utility).toLocaleString()} / hour. Shut down to stop supply and this maintenance charge.`:'Save older pending work first to enable the updated shutdown accounting.';
    if(note.textContent!==text)note.textContent=text;
  }
  const s = city.stats;
  $("cash").textContent = `§${Math.floor(city.cash).toLocaleString()}`;
  const net = s.income - s.expenses;
  $("budget").textContent =
    `${net < 0 ? "−" : "+"}§${Math.round(Math.abs(net)).toLocaleString()} / hour`;
  $("budget").classList.toggle("negative", net < 0);
  $("population").textContent = s.population.toLocaleString();
  $("happiness").textContent = `${s.happiness}% satisfaction`;
  $("utilities").textContent =
    `${s.power > 0 ? "Power on" : "No power"} · ${s.water > 0 && s.power > 0 ? "Water on" : "No water"}`;
  $("jobs").textContent = `${s.jobs.toLocaleString()} open / ${(s.jobCapacity??s.jobs).toLocaleString()} est. job slots`;
  $("clock").textContent =
    `Day ${Math.floor(city.minute / 1440) + 1} · ${String(Math.floor((city.minute % 1440) / 60)).padStart(2, "0")}:${String(Math.floor(city.minute % 60)).padStart(2, "0")}`;
  nativeSpeedPanel?.update(city,{name:document.querySelector('.city-name').textContent,editable:(!shared||mine)&&!pendingCommand,cityKey:speedCityKey()});
  nativeConstruction?.setEditable(!shared||mine);
}
function gamepad(dt) {
  const input = pad.sample(navigator.getGamepads?.() || []);
  const padLabel = input ? "Control pad connected" : "Keyboard & mouse";
  if ($("pad").textContent !== padLabel) $("pad").textContent = padLabel;
  $("pad-cursor").hidden = !input || !started;
  if (!input) {
    if (hadPad) {
      drag = null;
      padRoad = null;
      view.showGhost(null);
    }
    hadPad = false;
    return;
  }
  hadPad = true;
  if($('reset-dialog').open){
    if(resetFlight)return;
    if(input.pressed[1])$('reset-cancel').click();
    else if(input.pressed[14]||input.pressed[15]){$(document.activeElement===$('reset-confirm')?'reset-cancel':'reset-confirm').focus();}
    else if(input.pressed[0])$(document.activeElement===$('reset-confirm')?'reset-confirm':'reset-cancel').click();
    return;
  }
  if (!started) {
    if (openingSite) return;
    if (shared) {
      const select = $("region-site");
      if (input.pressed[14] || input.pressed[15]) {
        const list = $("region-select");
        list.selectedIndex =
          (list.selectedIndex +
            (input.pressed[15] ? 1 : list.options.length - 1)) %
          list.options.length;
        list.dispatchEvent(new Event("change"));
      }
      if (input.pressed[12] || input.pressed[13]) {
        select.selectedIndex =
          (select.selectedIndex +
            (input.pressed[13] ? 1 : select.options.length - 1)) %
          select.options.length;
        select.dispatchEvent(new Event("change"));
      }
    }
    if(input.pressed[3]&&!$("reset-selected").hidden)$("reset-selected").click();
    if (input.pressed[0] && !$("play").disabled) $("play").click();
    if (input.pressed[2] && !$("preview").disabled) $("preview").click();
    return;
  }
  const [lx, ly, rx, ry] = input.axes;
  mouse.x = Math.max(12, Math.min(innerWidth - 12, mouse.x + lx * dt * 580));
  mouse.y = Math.max(70, Math.min(innerHeight - 140, mouse.y + ly * dt * 580));
  $("pad-cursor").style.left = `${mouse.x}px`;
  $("pad-cursor").style.top = `${mouse.y}px`;
  if ($("help-dialog").open) {
    if (input.pressed[0] || input.pressed[1]) $("help-dialog").close();
    if (input.down[12] || input.down[13])
      $("help-dialog").scrollTop += (input.down[13] ? 1 : -1) * dt * 320;
    if (input.pressed[14] || input.pressed[15]) {
      $("volume").value = Math.max(
        0,
        Math.min(
          100,
          Number($("volume").value) + (input.pressed[15] ? 10 : -10),
        ),
      );
      $("volume").dispatchEvent(new Event("input", { bubbles: true }));
    }
    return;
  }
  if(input.pressed[11]&&mine&&['road','r','c','i','power','water','civic'].includes(tool))$('auto-demolish').click();
  if(input.pressed[10]&&mine){$("reset-city").click();return;}
  if (input.pressed[8]) {
    $("help").click();
    return;
  }
  if (input.pressed[14] || input.pressed[15]) {if(tool==='civic')cycleCivicCategory(input.pressed[15]?1:-1);else cycleMapOverlay(input.pressed[15] ? 1 : -1);}
  if (input.pressed[3]) $("save").click();
  view.pan(rx * dt * 220, -ry * dt * 220);
  if (input.down[12] || input.down[13]) {
    const direction = view.camera.position.clone().sub(view.controls.target);
    const factor = Math.exp((input.down[12] ? -1 : 1) * dt * 0.9);
    const distance = Math.max(80, Math.min(2600, direction.length() * factor));
    direction.setLength(distance);
    view.camera.position.copy(view.controls.target).add(direction);
  }
  if (input.pressed[4])
    setTool(tools[(tools.indexOf(tool) + tools.length - 1) % tools.length]);
  if (input.pressed[5])
    setTool(tools[(tools.indexOf(tool) + 1) % tools.length]);
  if (input.pressed[9]) togglePause();
  if (input.pressed[1]) {
    drag = null;
    padRoad = null;
    setTool("inspect");
  }
  if (input.pressed[2]) { if (tool === "road") cycleRoadChoice(); else if(['power','water','civic'].includes(tool))cycleCivicChoice(); else if(tool==="inspect"&&!$("unit-toggle").hidden&&!$("unit-toggle").disabled)$("unit-toggle").click(); else rotatePlacement(1); }
  if(tool==='civic'&&(input.pressed[6]||input.pressed[7]))rotatePlacement(input.pressed[7]?1:-1);
  if(tool==='road'&&(input.pressed[6]||input.pressed[7]))cycleRoadAction(input.pressed[7]?1:-1);
  if (input.pressed[0]) {
    lastPaint = "";
    const point = view.worldAt(mouse.x, mouse.y);
    if (point) {
      if (tool === "road") {
        if(roadAction!=='build')changeRoadAt(point);
        else if (padRoad) finishRoad(point);
        else {
          beginRoad(point);
          padRoad = true;
        }
      } else act(point);
    }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!view || !city || document.hidden) return;
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;
  gamepad(dt);
  if (!started) {
    view.render(now);
    return;
  }
  if (started && !$("help-dialog").open&&!$("reset-dialog").open&&!resetFlight) {
    view.pan(
      ((keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0)) * dt * 240,
      ((keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0)) * dt * 240,
    );
    if((!shared||mine)&&typeof city.nativeTraffic?.advanceFrame==='function'){
      if(city.speed>0){
        const before=city.lots.filter(lot=>lot.grown).length;
        let result;
        try{result=city.advanceFrame(dt*city.speed);nativeFrameVersion++;}
        catch(error){
          city.speed=0;syncSpeedControls();console.error(error);
          toast('Simulation paused after a traffic error. Your city is retained; camera controls and Save remain available.');
        }
        if(result){
        if(shared&&mine){
          if(!draft.length)recordDraft({type:'native-frame'});
          if(result.ticks)recordDraft({type:'ticks',value:result.ticks});
          persistRecovery();
        }
        if(city.lots.filter(lot=>lot.grown).length>before)sound('objective');
        }
      }
      accumulator=0;
    }else if(!shared||mine)accumulator += dt * city.speed * city.clock.tickRate;
    let ticks = 0;
    while (accumulator >= 1 && ticks < 20) {
      const before = city.lots.filter((l) => l.grown).length;
      city.tick();
      if (shared && mine) recordDraft({ type: "ticks", value: 1 });
      if (city.lots.filter((l) => l.grown).length > before) sound("objective");
      accumulator--;
      ticks++;
    }
    const point = tool !== "inspect" && (mouseOverCanvas||hadPad) ? view.worldAt(mouse.x, mouse.y) : null;
    view.showConstructionGrid(point&&gridEnabled&&(tool!=="road"||roadAction==='build')&&["road","r","c","i","power","water","civic"].includes(tool)?constructionFrame(tool==='road'?null:nearestOnRoad(point,city.roads)):null,point);
    if (point) {
      if(tool==='road'&&roadAction!=='build'){
        const key=`${point.x.toFixed(2)},${point.y.toFixed(2)},${city.revision},${city.cash},${roadAction}`;
        if(roadPreviewKey!==key){const near=city.roadAt(point,2);roadPreviewPlan=near?city.roadChangePlan(near.road.id,roadAction):{ok:false,message:'Point at a city road.'};roadPreviewKey=key;}
        const plan=roadPreviewPlan;
        view.showGhost(null,plan.ok,plan.road?{a:plan.road.a,b:plan.road.b,width:city.roadWidth(plan.road)}:null);
        if($("tool-hint").textContent!==plan.message)$("tool-hint").textContent=plan.message;
      } else if (tool === "road" && drag && !drag.painting) {
        const plan=constructionPlan(point),endpoints=city.roadEndpoints(drag,point);
        view.showGhost(null,plan.ok,roadShape==='curvy'?{points:plan.points??[],width:city.roadWidth({sourceEntry:roadEntry})}:['circle','ellipse'].includes(roadShape)?{points:plan.points??[],width:city.roadWidth({sourceEntry:roadEntry})}:['rectangle','square'].includes(roadShape)?{segments:plan.segments??[],width:city.roadWidth({sourceEntry:roadEntry})}:roadShape==='arc'&&drag.handle?{points:plan.points??[],width:city.roadWidth({sourceEntry:roadEntry})}:endpoints?{...endpoints,width:city.roadWidth({sourceEntry:roadEntry})}:null,plan.ok?plan:null);
        if($('tool-hint').textContent!==plan.message)$('tool-hint').textContent=plan.message;

      } else if (["r", "c", "i", "power", "water", "civic"].includes(tool)) {
        const plan=constructionPlan(point),lot=plan.lot;
        view.showGhost(['power','water','civic'].includes(tool)&&!civicReady?null:lot,plan.ok,null,plan.ok?plan:null);
        if($('tool-hint').textContent!==plan.message)$('tool-hint').textContent=plan.message;
      } else view.showGhost(null);
    } else view.showGhost(null);
    if (autosaveEnabled && now - lastSave >= AUTOSAVE_MS) {
      if (shared) void saveRegion();
      else
        try {
          localStorage.setItem("simcity2013-native-autosave", city.serialize());
        } catch {}
      lastSave = now;
    }
  }
  if(!started||$("help-dialog").open||$("reset-dialog").open){view.showConstructionGrid(null);view.showGhost(null);}
  view.sync(city);
  const entrance = view.controls.target
    .clone()
    .set(
      shared ? (city.roads.find((r) => r.gateway)?.b.x ?? 0) : 0,
      shared ? (city.roads.find((r) => r.gateway)?.b.y ?? -128) : -128,
      shared
        ? (city.terrain?.height(
            city.roads.find((r) => r.gateway)?.b.x ?? 0,
            city.roads.find((r) => r.gateway)?.b.y ?? -128,
          ) ?? 0)
        : 0,
    )
    .project(view.camera);
  $("entrance").hidden =
    !started ||
    city.roads.some((r) => !r.gateway) ||
    Math.abs(entrance.x) > 1 ||
    Math.abs(entrance.y) > 1;
  $("entrance").style.left =
    `${((entrance.x + 1) * canvas.clientWidth) / 2 + 12}px`;
  $("entrance").style.top =
    `${((1 - entrance.y) * canvas.clientHeight) / 2 - 34}px`;
  view.render(now);
  if (now - lastHud > 250) {
    updateHud();
    lastHud = now;
  }
  if (now > toastUntil) $("toast").style.opacity = "0";
}
(async () => {
  try {
    const resourceLoads=new Map(),readRuntimeJSON=path=>{
      if(!resourceLoads.has(path))resourceLoads.set(path,(async()=>{
          const response = await fetch(assetUrl(`./${path}`));
          if (!response.ok)
            throw Error(
              `A required game resource could not be loaded: ${path}`,
            );
          return response.json();
      })());
      return resourceLoads.get(path);
    };
    const [coreAssets,nativeRuntimeAssets]=await Promise.all([
      Promise.all(["catalog.json", "rules/economy.json", "regions/catalog.json", "rules/clock.json", "rules/unit-controls.json","ui/native-menus/catalog.json","rules/secondary-units.json","rules/resource-init.json","rules/global-bins.json","rules/city-global-resources.json","rules/residential-maps.json","rules/regional-population.json"].map(path=>readRuntimeJSON('assets/'+path))),
      loadNativeCityRuntimeAssets(readRuntimeJSON),
    ]);
    const [catalog, economyRules, definitions, clock, unitControls,menus,secondary,resources,globalDeclarations,globalSelection,nativeMapDefinitions,nativeRegionalDefinitions]=coreAssets;
    nativeMenus=menus;
    regionDefinitions = definitions;
    city = new City(catalog, economyRules, {clock,unitControls,nativeUnitDefinitions:{secondary,resources},nativeRegionalDefinitions,nativeGlobalDefinitions:{declarations:globalDeclarations,selected:globalSelection},nativeMapDefinitions,nativeTrafficFactory:createNativeCityRuntimeFactory({assets:nativeRuntimeAssets})});
    city.developmentPolicy=1;city.maintenancePolicy=1;
    for(const category of civicCategoryChoices){const option=document.createElement('option');option.value=category;option.textContent=category;$('building-category').append(option);}
    populateCivicInventory();
    mountOriginalToolbar($('construction-menu'),{assetUrl,menus:nativeMenus,editable:()=>!shared||mine,select:(target,category)=>{setTool(target);if(category)setCivicCategory(category);}});
    $('game').append($('construction-menu'));
    nativePalettes=mountOriginalPalettes({assetUrl,roads:BUILDABLE_ROADS,onRoadType:entry=>{roadEntry=entry;updateRoadChoice();},onRoadAction:setRoadAction,onRoadShape:setRoadShape,onCancel:()=>setTool('inspect'),onCityInfo:showCityOptions,onMapInfo:showMapOptions});
    nativeConstruction=mountNativeConstructionUI({assetUrl,onSelect:selectNativeConstructionAsset,onCategory:selectNativeConstructionCategory,onCancel:()=>setTool('inspect'),onKey:message=>window.dispatchEvent(new KeyboardEvent(message.event==='keyup'?'keyup':'keydown',{...message,bubbles:true,cancelable:true})),onError:message=>toast('Original construction interface: '+message)});
    nativeInspector=mountNativeInspector({assetUrl,onToggle:id=>{if(id===inspectedLotId&&(!shared||(mine&&!pendingCommand)))$('unit-toggle').click();},onRoadAction:inspectRoadAction,onClose:()=>setTool('inspect'),onKey:message=>window.dispatchEvent(new KeyboardEvent(message.event==='keyup'?'keyup':'keydown',{...message,bubbles:true,cancelable:true})),onError:message=>toast('Original inspection interface: '+message)});
    nativeSpeedPanel=mountNativeCityUI({assetUrl,onSelect:setSpeed,onTax:value=>{if(shared&&(!mine||pendingCommand))return;$('tax').value=String(value);$('tax').oninput({target:$('tax')});},onPanelOpen:()=>setTool('inspect'),onKey:message=>window.dispatchEvent(new KeyboardEvent(message.event==='keyup'?'keyup':'keydown',{key:message.key,code:message.code,shiftKey:!!message.shiftKey,ctrlKey:!!message.ctrlKey,altKey:!!message.altKey,metaKey:!!message.metaKey,repeat:!!message.repeat,bubbles:true,cancelable:true})),onSound:()=>{},onError:message=>toast('Original interface: '+message)});
    syncSpeedControls();
    setTool(tool);
    view = new CityView(canvas, catalog);
    if (!shared) await (modelsReady = view.load());
    view.sync(city);
    updateHud();
    if (shared) {
      let recoveryStorage=localStorage;
      try{recoveryStorage=await openCityRecoveryStorage({fallback:localStorage,scope:`simcity-recovery-v1:${backendBase.origin+backendBase.pathname}:${savedConnection.identity?savedConnection.identity+':':''}`});}
      catch{toast('Larger city recovery storage is unavailable. Save or export pending work before closing this tab.');}
      regionClient=new RegionClient(backendBase,{token:savedConnection.token,identity:savedConnection.identity,storage:recoveryStorage});
      regionClient.addEventListener('change',event=>{
        if(event.detail.type==='session')rememberConnection();
        if(event.detail.type==='offline'){if(draft.length)offlinePending=true;persistRecovery();updateConnectionStatus();}
        if(event.detail.type==='online')updateConnectionStatus();
        if(event.detail.type==='cache_error'){toast('Browser recovery storage is unavailable. Keep this tab open and export pending work.');$('export-recovery').hidden=false;}
      });
      try{await regionClient.start({preferCache:true});rememberConnection();}catch(error){$('connection-status').textContent='Online regions unavailable. Previously cached cities will appear when available. Connect online to open an uncached city.';}

      setInterval(() => {
        if (!document.hidden)
          void regionClient
            .start()
            .then(() => {
              rememberConnection();if(started)return regionClient.online?reconnectCity():undefined;return regionChoices();
            })
            .catch((error) => toast(error.message));
      }, 300000);
      regionView = new RegionView($("region-map"), (uid) => {
        $("region-site").value = String(uid);
        $("region-site").dispatchEvent(new Event("change"));
      });
      await regionView.load();
      try{await regionChoices();}catch{ $('play').disabled=true;$('preview').disabled=true; }
      regionClient.addEventListener("change", (event) => {
        const message = event.detail;
        if (document.hidden) return;
        if (message.type === "disconnected")
          toast("Region connection lost. Reconnecting…");
        if (message.type === "connected") {
          if (selectedSite && !openingSite)
            void refreshCity().catch((error) => toast(error.message));
          void regionChoices().catch((error) => toast(error.message));
        }
        if (message.type === "region_changed")
          void regionChoices().catch((error) => toast(error.message));
        if (
          message.type === "city_changed" &&
          message.uid === selectedSite &&
          message.region === selectedRegion &&
          !pendingCommand &&
          (message.revision === undefined ||
            message.revision > serverRevision) &&
          !openingSite
        )
          void refreshCity().catch((error) => toast(error.message));
      });
      $("save").textContent = "Save city";
      $("load").textContent = "Region";
    }
    if(!shared||$('region-site').options.length)$("play").disabled = false;
    updateConnectionStatus();
    if (!shared) $("play").textContent = "Start city";
    toast("Original assets loaded.");
    window.simcityDev = {
      city,
      view,
      regionView,
      setTool,
      sharedCommand,
      refreshCity,
    };
    requestAnimationFrame(frame);
    if(regionClient?.cachedStartup)void reconnectCity();
  } catch (e) {
    console.error(e);
    $("loading-error").textContent = e.message;
    $("play").textContent = "Unable to start";
  }
})();

$("autosave").checked = autosaveEnabled;
$("autosave").onchange = (event) => {
  autosaveEnabled = event.target.checked;
  localStorage.setItem("simcity-region-autosave", String(autosaveEnabled));
  lastSave = performance.now();
};
window.addEventListener("beforeunload", (event) => {
  if (draft.length) {
    persistRecovery(true);event.preventDefault();
    event.returnValue = "";
  }
});
window.addEventListener('pagehide',()=>persistRecovery(true));
