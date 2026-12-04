import { SurroundingsField } from "./surroundings.js";
import { RESOURCE_MAPS, MAP_MODE_COUNT } from "./resource-maps.js";
import { assetUrl } from "./assets.js";
import {constructionFrame} from "./construction-grid.js";
import { City, residentialRoles,nearestOnRoad } from "./simulation.js";
import { laneTable } from "./road-network.js";
import { roadProfile, BUILDABLE_ROADS, STREET_ENTRY } from "./road-surfaces.js";
import { CityView } from "./renderer.js";
import { PadInput } from "./input.js";
import { RegionClient } from "./multiplayer.js";
import { HeightField, bootstrapRoads } from "./terrain.js";
import { terrainMaterial } from "./terrain-material.js";
import { RegionView } from "./region-view.js";
const $ = (id) => document.getElementById(id),
  tools = ["inspect", "road", "r", "c", "i", "power", "water", "bulldoze", "civic"];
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
        const [buffer, paths, ecology, surroundings] = await Promise.all([
          fetch(assetUrl(base + site.terrain.file)).then((r) =>
            r.arrayBuffer(),
          ),
          fetch(assetUrl(base + site.paths)).then((r) => r.json()),
          fetch(assetUrl(base + site.ecology.file)).then((r) =>
            r.arrayBuffer(),
          ),
          fetch(assetUrl(base + site.surroundings.file)).then(r=>{if(!r.ok)throw Error("Original regional surroundings could not load");return r.arrayBuffer()}),
        ]);
        return {
          terrain: new HeightField(buffer, site.terrain, manifest),
          roads: bootstrapRoads(paths.curves),
          units: paths.units,
          surroundings,
          ecology,
          manifest,
          site,
        };
      })(),
    );
  return siteCache.get(key);
}
const shared = document.body.dataset.multiplayer === "true";
let regionClient,
  selectedSite,
  serverRevision = 0,
  mine = false,
  refreshSequence = 0;
async function refreshCity() {
  if (!selectedSite) return;
  if (started && mine && !openingSite) return;
  const site = selectedSite,
    region = selectedRegion,
    template = selectedTemplate,
    sequence = ++refreshSequence;
  const snapshot = await regionClient.city(selectedRegion, site);
  const layout = await loadTerrainSite(site, template);
  const terrainKey = `${template}:${site}`;
  if (
    site !== selectedSite ||
    region !== selectedRegion ||
    sequence !== refreshSequence
  )
    return;
  accumulator = 0;
  inspectedLotId=null;
  $("unit-toggle").hidden=true;
  serverRevision = snapshot.revision;
  mine = snapshot.mine && !previewMode;
  city.trafficRules = view.trafficRules;
  if (snapshot.state) city.restore(snapshot.state);
  else
    city.restore(
      new City(city.catalog, city.economyRules, {
        clock: city.clock,
        initialTicks: layout.site.initialTicks,
        terrain: layout.terrain,
        roads: layout.roads,
        roadTypes: view.roadTypes,
        trafficRules: view.trafficRules,
        unitControls: city.unitControlRules,
      }).serialize(),
    );
  city.developmentPolicy=1;
  city.terrain = layout.terrain;
  city.roadTypes = view.roadTypes;
  if (terrainSite !== terrainKey) {
    const [material] = await Promise.all([terrainMaterial(layout, view.renderer), view.interchanges.prepare(layout.units), view.highways.prepare(regionView.curves,layout.site.origin), view.railways.prepare(regionView.curves,layout.site.origin)]);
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
    view.highways.set(regionView.curves,layout.site.origin,layout.manifest.seaZ,terrainKey);
    view.railways.set(regionView.curves,layout.site.origin,layout.manifest.seaZ,terrainKey);
    terrainSite = terrainKey;
    setMapOverlay(view.overlayMode ?? 0);
  }
  document.querySelector(".city-name").textContent =
    `${snapshot.name} · ${mine ? "Your city" : snapshot.claimed ? "Visiting" : "Unclaimed site"}`;
  $("save").disabled = !mine;
  $("reset-city").hidden=!mine;
  for (const button of document.querySelectorAll("[data-speed]")) {
    button.disabled = !mine;
    button.classList.toggle(
      "active",
      Number(button.dataset.speed) === city.speed,
    );
  }
  $("tax").disabled = !mine;
  $("auto-demolish").disabled=!mine;
  for (const button of document.querySelectorAll("[data-tool]"))
    button.disabled = !mine && button.dataset.tool !== "inspect";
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
  view.sync(city);
  updateHud();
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
}
function sharedCommand(command) {
  if (!mine) return;
  let result;
  switch (command.type) {
    case "road":
      result = city.road(command.a, command.b, command.sourceEntry,command.autoDemolish===true);
      break;
    case "road-change":
      result=city.changeRoad(command.roadId,command.direction);
      break;
    case "plop":
      result = city.plop(command.point, command.category, command.rotation, command.asset,command.autoDemolish===true,command.alignRoad===true);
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
      document
        .querySelectorAll("[data-speed]")
        .forEach((b) =>
          b.classList.toggle("active", Number(b.dataset.speed) === city.speed),
        );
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
    type: "batch",
    development:1,
    actions: structuredClone(draft),
    id: crypto.randomUUID(),
  };
  const batch = retryBatch;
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
      if (!result.ok)
        throw Error(
          result.code === "stale_revision"
            ? "Another tab saved this city. Your unsaved work is retained; close the other tab before resolving the conflict."
            : result.code || "Save rejected",
        );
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
      retryBatch = null;
      $("save").textContent = draft.length ? "Save city *" : "Save city";
      toast("City saved to the region.");
    } catch (error) {
      toast(`Not saved: ${error.message}`);
    } finally {
      pendingCommand = false;
      saveFlight = null;
    }
  })();
  return saveFlight;
}
function openCityReset(target){
  if(!target||openingSite||resetFlight||saveFlight){toast('Wait for the current city operation to finish.');return;}
  resetTarget={...target,id:crypto.randomUUID()};keys.clear();drag=null;padRoad=null;view?.showGhost(null);
  $('reset-heading').textContent=`Start ${target.name} over?`;$('reset-status').textContent='';
  $('reset-cancel').disabled=$('reset-confirm').disabled=false;$('reset-dialog').showModal();$('reset-cancel').focus();
}
$('reset-selected').onclick=()=>openCityReset(regionResetTarget);
$('reset-city').onclick=()=>{if(mine&&started)openCityReset({region:selectedRegion,uid:selectedSite,revision:serverRevision,name:document.querySelector('.city-name').textContent.split(' · ')[0]});};
$('reset-cancel').onclick=()=>{if(!resetFlight)$('reset-dialog').close();};
$('reset-dialog').addEventListener('cancel',event=>{if(resetFlight)event.preventDefault();});
$('reset-confirm').onclick=async()=>{
  if(!resetTarget||resetFlight)return;const target=resetTarget;let committed=false;resetFlight=true;
  $('reset-cancel').disabled=$('reset-confirm').disabled=true;$('reset-status').textContent='Resetting city…';
  try{
    const result=await regionClient.reset(target.region,target.uid,target.revision,target.id);
    if(!result.ok)throw Error(result.code==='stale_revision'?'The city changed in another tab. Close this dialog, refresh the region and confirm again.':result.code||'Reset rejected');
    committed=true;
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
    option.textContent = `${site.name} - ${site.mine ? "Your city" : site.claimed ? "Visit city" : "Available to claim"}`;
    select.append(option);
  }
  if ([...select.options].some((o) => o.value === previous))
    select.value = previous;
  const update = () => {
    const site = active.sites.find((s) => s.uid === Number(select.value));
    regionResetTarget=site.mine?{region:selectedRegion,uid:site.uid,revision:site.revision,name:site.name}:null;
    $("reset-selected").hidden=!site.mine;
    $("reset-selected").disabled=openingSite;
    $("play").textContent = site.mine
      ? "Continue city"
      : site.claimed
        ? "Visit city"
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
  roadPreviewKey = '',
  roadPreviewPlan = null,
  inspectedLotId = null,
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
function setTool(next) {
  tool = next;
  $("density-info").hidden=true;
  $("auto-demolish-options").hidden=!["road","r","c","i","power","water","civic"].includes(tool)||(shared&&!mine);
  inspectedLotId = null;
  $("unit-toggle").hidden = true;
  drag = null;
  padRoad = null;
  lastPaint = "";
  for (const b of document.querySelectorAll("[data-tool]"))
    b.classList.toggle("active", b.dataset.tool === tool);
  $("road-options").hidden = tool !== "road" || (shared && !mine);
  $("building-options").hidden = tool !== "civic" || (shared && !mine);
  const [title, description, hint] = descriptions[tool];
  $("tool-title").textContent = title;
  $("tool-description").textContent = description;
  $("tool-hint").textContent = hint;
  if (tool === "road") updateRoadChoice();
  if (tool === "civic") updateCivicChoice();
  view?.showGhost(null);view?.showConstructionGrid(null);
  if (started) sound("select");
}
function updateRoadChoice() {
  const choice = BUILDABLE_ROADS.find(r => r.entry === roadEntry);
  $("road-type").value = String(roadEntry);
  $("road-action").value=roadAction;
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
    $("tool-description").textContent = descriptions.road[1] + (roadEntry===0x6fb8287e?' Original tram tracks are included; streetcar operation is still in development.':'');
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
function civicAsset(){return city?.catalog.find(asset=>asset.id===civicAssetId&&asset.category==='civic');}
function civicHint(asset){return `§${city.constructionCost(asset).toLocaleString()} construction · §${asset.upkeep.toLocaleString()} / hour`;}
function updateCivicChoice(){
  const asset=civicAsset();if(!asset)return;
  $("building-type").value=asset.id;
  $("tool-title").textContent=asset.name;
  $("tool-description").textContent=asset.buildGroup==='Parks & recreation'
    ? 'Place this original park beside a road. Visitor and land-value effects are still in development.'
    : 'Place this original civic building beside a road. Service vehicles, coverage and progression are still in development.';
  const thumbnail=$("building-thumbnail");thumbnail.hidden=!asset.thumbnail;
  if(asset.thumbnail)thumbnail.src=assetUrl('./assets/'+asset.thumbnail);
  const sequence=++civicChoiceSequence;civicReady=false;
  $("tool-hint").textContent='Loading building…';
  if(!view?.assetsReady)return;
  void view.prepareAsset(asset).then(()=>{
    if(sequence!==civicChoiceSequence||tool!=='civic')return;
    civicReady=true;$("tool-hint").textContent=civicHint(asset);
  }).catch(error=>{if(sequence===civicChoiceSequence){$("tool-hint").textContent='This building could not load.';toast(error.message);}});
}
function cycleCivicChoice(direction=1){
  const choices=city?.assets('civic')??[];if(!choices.length)return;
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
  inspectedLotId=null;
  $("unit-toggle").hidden=true;
  const l = city.lotAt(point);
  if (!l) {
    setTool("inspect");
    const near = city.roadAt(point,2);
    if (near) {
      const profile = roadProfile(city.roadTypes, near.road),
        lanes = laneTable(city.trafficRules, near.road);
      $("tool-title").textContent = profile?.name || "City road";
      $("tool-description").textContent =
        `${lanes?.lanesPerDirection ?? 1} car lane${lanes?.lanesPerDirection === 1 ? "" : "s"} each way · ${city.roadWidth(near.road)} m wide`;
      $("tool-hint").textContent = city.connectedRoads().has(near.road.id)
        ? "Connected to the regional entrance"
        : "No regional road connection";
    }
    return;
  }
  inspectedLotId=l.id;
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
    power: "Wind power plant",
    water: "Water tower",
  }[l.category]??a.name;
  $("tool-description").textContent = !l.grown
    ? "Zoned land. Waiting for development."
    : `${city.canToggle(l)&&!city.unitIsOpen(l)?"Shut down · ":""}${l.connected ? "Road connected" : "No regional road connection"} · ${l.powered ? "Power supplied" : "No power"} · ${l.watered ? "Water supplied" : "No water"}`;
  $("density-info").hidden=!["r","c","i"].includes(l.category);
  updateDensityInfo();
  $("tool-hint").textContent =
    l.category === "r"
      ? `${Math.floor((a.props["0a7917cb"] || 0) * l.occupancy)} / ${a.props["0a7917cb"] || 0} residents · Worker capacity ${residentialRoles(a).workers}`
      : `${Math.floor(a.props["0a7917c3"] || 0)} jobs · ${(a.displayName||a.name).replaceAll("_", " ")}`;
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
function constructionPlan(point){
 const key=JSON.stringify([point.x.toFixed(2),point.y.toFixed(2),tool,rotation,civicAssetId,roadEntry,drag?.x,drag?.y,city.revision,city.cash,autoDemolish]);
 if(key!==constructionPreviewKey){constructionPreviewKey=key;constructionPreviewPlan=tool==='road'?city.roadPlan(drag,point,roadEntry,autoDemolish):city.placementPlan(city.parcel(point,tool,rotation,tool==='civic'?civicAssetId:undefined,true),autoDemolish);}
 return constructionPreviewPlan;
}
function act(point) {
  if (!point || !started) return;
  if(tool==='civic'&&!civicReady){toast('Wait for the building to finish loading.');return;}
  let result;
  if (tool === "inspect") {
    inspect(point);
    return;
  }
  if (shared) {
    if (tool === "bulldoze") void sharedCommand({ type: "bulldoze", point });
    else if (tool !== "road") {
      const lot = city.parcel(point, tool, rotation,tool==='civic'?civicAssetId:undefined,true),
        token = lot ? `${lot.x},${lot.y},${tool}${tool==='civic'?','+lot.asset:''}` : "";
      if (token === lastPaint) return;
      lastPaint = token;
      void sharedCommand({
        type: "plop",
        point,
        category: tool,
        autoDemolish,
        alignRoad:true,
        ...(tool==='civic'?{asset:civicAssetId}:{}),
        rotation: ((rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
      });
    }
    return;
  }
  if (tool === "bulldoze") result = city.bulldoze(point);
  else if (tool !== "road") {
    const lot = city.parcel(point, tool, rotation,tool==='civic'?civicAssetId:undefined,true);
    const token = lot ? `${lot.x},${lot.y},${tool}${tool==='civic'?','+lot.asset:''}` : "";
    if (token === lastPaint) return;
    lastPaint = token;
    result = city.plop(point, tool, rotation,tool==='civic'?civicAssetId:undefined,autoDemolish,true);
  }
  if (result) {
    toast(result.message);
    sound(result.ok ? "select" : "alert");
    view.sync(city);
    updateHud();
  }
}
function beginRoad(point) {
  drag = { x: point.x, y: point.y };
}
function finishRoad(point) {
  if (!drag || !point) return;
  if (shared) {
    void sharedCommand({ type: "road", a: drag, b: point, sourceEntry: roadEntry,autoDemolish });
    drag = null;
    padRoad = null;
    view.showGhost(null);
    return;
  }
  const result = city.road(drag, point, roadEntry,autoDemolish);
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
  if (e.button !== 0 || !started || $("help-dialog").open) return;
  canvas.setPointerCapture(e.pointerId);
  const point = view.worldAt(e.clientX, e.clientY);
  if (!point) return;
  lastPaint = "";
  if (tool === "road") {if(roadAction==='build')beginRoad(point);else changeRoadAt(point);}
  else {
    drag = ['r','c','i','bulldoze'].includes(tool)?{painting:true}:null;
    act(point);
  }
});
canvas.addEventListener("pointermove", (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (drag?.painting && e.buttons === 1)
    act(view.worldAt(e.clientX, e.clientY));
});
canvas.addEventListener("pointerup", (e) => {
  if (e.button === 0 && drag) {
    if (tool === "road") finishRoad(view.worldAt(e.clientX, e.clientY));
    drag = null;
    lastPaint = "";
  }
});
canvas.addEventListener("pointercancel", () => {
  drag = null;
  lastPaint = "";
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("keydown", (e) => {
  if($("reset-dialog").open)return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)||
      (e.target.tagName==='BUTTON'&&['Space','Enter'].includes(e.code))) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat) return;
    if (started) setSpeed(city.speed ? 0 : 1);
    return;
  }
  if(e.code==="KeyO"&&!e.repeat&&!$("help-dialog").open&&started&&tool==="inspect"&&!$("unit-toggle").hidden&&!$("unit-toggle").disabled){$("unit-toggle").click();return;}
  keys.add(e.code);
  const k = Number(e.key);
  if (e.key.length === 1 && k >= 0 && k < tools.length) setTool(tools[k]);
  if (e.key === "Escape") setTool("inspect");
  if(e.code==="KeyG"&&!e.repeat&&started&&["road","r","c","i","power","water","civic"].includes(tool))$("construction-grid").click();
  if (e.code === "KeyM") cycleMapOverlay();
  if (e.code === "KeyQ") { if (tool === "road") cycleRoadChoice(); else if(tool==='civic')cycleCivicChoice(-1); else rotation += Math.PI / 2; }
  if (e.code === "KeyE") { if (tool === "road") cycleRoadChoice(-1); else if(tool==='civic')cycleCivicChoice(); else rotation -= Math.PI / 2; }
  if (e.code === "KeyR"&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    if(tool==='civic')rotation+=Math.PI/2;
    else{const next=e.shiftKey?'downgrade':tool==='road'&&roadAction!=='build'?'build':'upgrade';setTool('road');setRoadAction(next);}
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  keys.clear();
  drag = null;
});
for (const b of document.querySelectorAll("[data-tool]"))
  b.onclick = () => setTool(b.dataset.tool);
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
  for (const button of document.querySelectorAll("[data-speed]"))
    button.classList.toggle("active", Number(button.dataset.speed) === speed);
  sound("select");
}
for (const b of document.querySelectorAll("[data-speed]"))
  b.onclick = () => setSpeed(Number(b.dataset.speed));
$("play").onclick = async (event) => {
  if (shared) {
    previewMode = event?.currentTarget?.id === "preview";
    openingSite = true;
    $("region-select").disabled = $("region-site").disabled = true;
    void unlockAudio().then(() => sound("select"));
    $("play").disabled = true;
    $("preview").disabled = true;
    try {
      selectedSite = Number($("region-site").value);
      regionClient.watch(selectedRegion, selectedSite, true);
      await (modelsReady ??= view.load());
      const before = await regionClient.city(selectedRegion, selectedSite);
      if (!before.claimed && !previewMode) {
        const claim = await regionClient.claim(selectedRegion, selectedSite);
        if (!claim.ok)
          throw Error("Someone just claimed this site. Choose another city.");
      }
      draft = [];
      retryBatch = null;
      await refreshCity();
      lastSave = performance.now();
    } catch (error) {
      openingSite = false;
      toast(error.message);
      await regionChoices().catch((error) => toast(error.message));
      $("play").disabled = false;
      $("preview").disabled = false;
      $("region-select").disabled = $("region-site").disabled = false;
      return;
    }
    openingSite = false;
    $("play").disabled = false;
    $("preview").disabled = false;
    $("region-select").disabled = $("region-site").disabled = false;
  }
  started = true;
  view.setActive(true);
  $("start").hidden = true;
  $("start").style.display = "none";
  toast(
    shared && !mine
      ? "Visiting city. Return to Region to claim an available site."
      : "Draw your first road from the regional entrance.",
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
        "Leave this city and discard unsaved changes? Choose Cancel, then Save city to keep them.",
      )
    )
      return;
    draft = [];
    retryBatch = null;
    regionClient.watch(null, null);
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
  if (document.hidden) regionClient.watch(null, null, true);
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
function updateDensityInfo(){
  const lot=city?.lots.find(l=>l.id===inspectedLotId);if(!lot||!['r','c','i'].includes(lot.category)){$('density-info').hidden=true;return;}
  const status=city.densityStatus(lot),names=['No growth','Low','Medium','High'];$('density-info').hidden=false;
  const text=`${names[status.density]} density · Road allows ${names[status.limit].toLowerCase()} · ${status.density===3?'Maximum density':status.progress+'% toward next stage · '+status.reason}`;
  if($('density-summary').textContent!==text)$('density-summary').textContent=text;$('density-progress').value=status.progress;
}
function updateHud() {
  updateDensityInfo();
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
  $("jobs").textContent = `${s.jobs.toLocaleString()} jobs`;
  $("clock").textContent =
    `Day ${Math.floor(city.minute / 1440) + 1} · ${String(Math.floor((city.minute % 1440) / 60)).padStart(2, "0")}:${String(Math.floor(city.minute % 60)).padStart(2, "0")}`;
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
  if (input.pressed[14] || input.pressed[15]) cycleMapOverlay(input.pressed[15] ? 1 : -1);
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
  if (input.pressed[9]) setSpeed(city.speed ? 0 : 1);
  if (input.pressed[1]) {
    drag = null;
    padRoad = null;
    setTool("inspect");
  }
  if (input.pressed[2]) { if (tool === "road") cycleRoadChoice(); else if(tool==='civic')cycleCivicChoice(); else if(tool==="inspect"&&!$("unit-toggle").hidden&&!$("unit-toggle").disabled)$("unit-toggle").click(); else rotation += Math.PI / 2; }
  if(tool==='civic'&&(input.pressed[6]||input.pressed[7]))rotation+=(input.pressed[7]?1:-1)*Math.PI/2;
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
    if(!shared||mine)accumulator += dt * city.speed * city.clock.tickRate;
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
        view.showGhost(null,plan.ok,endpoints?{...endpoints,width:city.roadWidth({sourceEntry:roadEntry})}:null,plan.ok?plan:null);
        if($('tool-hint').textContent!==plan.message)$('tool-hint').textContent=plan.message;

      } else if (["r", "c", "i", "power", "water", "civic"].includes(tool)) {
        const plan=constructionPlan(point),lot=plan.lot;
        view.showGhost(tool==='civic'&&!civicReady?null:lot,plan.ok,null,plan.ok?plan:null);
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
    const [catalog, economyRules, definitions, clock, unitControls] = await Promise.all(
      ["catalog.json", "rules/economy.json", "regions/catalog.json", "rules/clock.json", "rules/unit-controls.json"].map(
        async (path) => {
          const response = await fetch(assetUrl(`./assets/${path}`));
          if (!response.ok)
            throw Error(
              `A required game resource could not be loaded: ${path}`,
            );
          return response.json();
        },
      ),
    );
    regionDefinitions = definitions;
    city = new City(catalog, economyRules, {clock,unitControls});
    city.developmentPolicy=1;
    const groups=new Map();
    for(const asset of catalog.filter(asset=>asset.category==='civic')){
      let group=groups.get(asset.buildGroup);
      if(!group){group=document.createElement('optgroup');group.label=asset.buildGroup;groups.set(asset.buildGroup,group);$("building-type").append(group);}
      const option=document.createElement('option');option.value=asset.id;option.textContent=asset.name+' · §'+city.constructionCost(asset).toLocaleString();group.append(option);
      civicAssetId??=asset.id;
    }
    view = new CityView(canvas, catalog);
    if (!shared) await (modelsReady = view.load());
    view.sync(city);
    updateHud();
    if (shared) {
      regionClient = new RegionClient();
      await regionClient.start();
      setInterval(() => {
        if (!document.hidden)
          void regionClient
            .regions(true)
            .then(() => {
              if (!started) return regionChoices();
            })
            .catch((error) => toast(error.message));
      }, 300000);
      regionView = new RegionView($("region-map"), (uid) => {
        $("region-site").value = String(uid);
        $("region-site").dispatchEvent(new Event("change"));
      });
      await regionView.load();
      await regionChoices();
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
    $("play").disabled = false;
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
    event.preventDefault();
    event.returnValue = "";
  }
});
