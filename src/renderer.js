import {RenderCadence} from "./render-cadence.js";
import {constructionGrid,snapInFrame} from "./construction-grid.js";
import { RegionalHighways, RegionalPaths } from "./highways.js";
import {OriginalCityRegionConnections} from './city-region-connections.js';
import { surroundingsGeometry } from "./surroundings.js";
import { Interchanges } from "./interchanges.js";
import { WindRotors } from "./wind-rotors.js";
import { PlacementPreview } from "./placement-preview.js";
import { LotTrees } from "./lot-trees.js";
import { secondaryVisuals, unitPlacementMatrix } from "./unit-transforms.js";
import { MAP_MODE_COUNT } from "./resource-maps.js";
import { lotMaterial } from "./lot-material.js";
import { roadSurfaces,roadWidth } from "./road-surfaces.js";
import { RoadProjection } from "./road-projection.js";
import { assetUrl } from "./assets.js";
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";
const colors = {
  r: 0x72bd55,
  c: 0x5db5e4,
  i: 0xe0c34b,
  power: 0xc6c9c6,
  water: 0xa2c9d0,
  civic: 0x8ab8c5,
};
export class CityView {
  constructor(canvas, catalog) {
    this.catalog = catalog;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbdd8e1);
    this.scene.fog = new THREE.Fog(0xbdd8e1, 1700, 4200);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
    this.drawCadence=new RenderCadence(60);
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.camera = new THREE.PerspectiveCamera(42, 1, 1, 6500);
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(390, -560, 430);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, -20, 0);
    this.controls.enableDamping = true;
    this.controls.addEventListener("change", () => {
      this.dirty = true;
    });
    this.controls.minDistance = 80;
    this.controls.maxDistance = 2600;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.ROTATE,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.scene.add(new THREE.HemisphereLight(0xe9f2ff, 0x6a7045, 2.1));
    const sun = new THREE.DirectionalLight(0xfff0d4, 3.1);
    sun.position.set(-300, -400, 700);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -500,
      right: 500,
      top: 500,
      bottom: -500,
      near: 10,
      far: 1800,
    });
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.15;
    this.scene.add(sun);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2048, 2048),
      new THREE.MeshStandardMaterial({ color: 0x849667, roughness: 1 }),
    );
    ground.receiveShadow = true;
    ground.position.z = -0.12;
    this.ground = ground;
    this.scene.add(ground);
    const points = [
      [-1024, -1024],
      [-1024, 1024],
      [1024, 1024],
      [1024, -1024],
      [-1024, -1024],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0.2));
    this.scene.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineDashedMaterial({
          color: 0xd6eee6,
          dashSize: 12,
          gapSize: 10,
        }),
      ),
    );
    this.scene.children.at(-1).computeLineDistances();
    this.boundary = this.scene.children.at(-1);
    this.roads = new THREE.Group();
    this.lots = new THREE.Group();
    this.scene.add(this.roads, this.lots);
    this.interchanges = new Interchanges(this.scene);
    this.highways = new RegionalHighways(this.scene,()=>this.roadMaterials);
    this.railways = new RegionalPaths(this.scene,()=>this.roadMaterials,{entry:0x7b7a0394,resource:"railways",name:"original-regional-railways",includeCity:true});
    this.regionalConnections = new OriginalCityRegionConnections(this.scene,()=>this.roadMaterials);
    this.lotTrees = new LotTrees(this.scene,()=>{this.lastRevision=-1;this.dirty=true});
    this.windRotors=new WindRotors(this.scene,this.catalog,slots=>this.material(slots),()=>{this.lastRevision=-1;this.dirty=true;this.renderer.shadowMap.needsUpdate=true});
    this.cityActive = false;
    this.currentCity=null;this.nativeTrafficOwner=null;this.nativeTrafficRenderer=null;this.nativeTrafficLoad=null;this.nativeTrafficError=null;this.nativeTrafficRenderers=new Map();
    this.nativePedestrianRenderer=null;this.nativePedestrianLoad=null;this.nativePedestrianError=null;
    this.assetsReady = false;
    this.models = new Map();
    this.textureCache = new Map();
    this.buildingNormalBindings=new WeakMap();
    this.ray = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.ghost = new THREE.Group();
    this.scene.add(this.ghost);
    this.placementPreview = new PlacementPreview();
    this.scene.add(this.placementPreview.group);
    this.reticle = new THREE.Group();
    this.scene.add(this.reticle);
    this.lastRevision = -1;
    this.roadKey = null;
    this.lotKey = null;
    this.dirty = true;
    this.selected = null;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
  }
  resize() {
    const { clientWidth: w, clientHeight: h } =
      this.renderer.domElement.parentElement;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
  setActive(active) {
    this.cityActive=active;this.lastRevision=-1;
    if (!active){this.showGhost(null);this.showConstructionGrid(null);this.clearNativeCars();this.nativePedestrianRenderer?.clear();if(this.nativePedestrianRenderer)this.nativePedestrianRenderer.group.visible=false;}
  }
  async setOverlay(mode) {
    if (!Number.isInteger(mode) || mode < 0 || mode >= MAP_MODE_COUNT) throw Error("Unknown terrain overlay");
    this.overlayMode = mode;
    const uniform = this.ground.material.userData.overlayUniform;
    if (uniform) uniform.value = mode < 4 ? mode : 0;
    this.dirty = true;
    await this.ground.material.userData.selectOverlay?.(mode);
    this.dirty = true;
  }
  setSurroundings(field,material){
    if(this.surroundings){this.scene.remove(this.surroundings);this.surroundings.geometry.dispose();this.surroundings.material.dispose();}
    const data=surroundingsGeometry(field),geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(data.positions,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    this.surroundings=new THREE.Mesh(geometry,material);this.surroundings.name="original-regional-surroundings";
    this.surroundings.receiveShadow=true;this.scene.add(this.surroundings);
    this.water.scale.set(1.5,1.5,1);this.dirty=true;this.renderer.shadowMap.needsUpdate=true;
  }
  setTerrain(terrain, roads = [], material) {
    this.terrain = terrain;this.constructionGridKey=null;
    this.roadProjection = new RoadProjection((x,y)=>terrain.height(x,y));
    this.lotTrees?.invalidate();
    this.windRotors?.invalidate();
    const size = 257,
      positions = [],
      indices = [],
      colors = [];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const wx = -1024 + x * 8,
          wy = -1024 + y * 8,
          z = terrain.height(wx, wy);
        positions.push(wx, wy, z);
        const slope =
          Math.hypot(
            terrain.height(wx + 8, wy) - terrain.height(wx - 8, wy),
            terrain.height(wx, wy + 8) - terrain.height(wx, wy - 8),
          ) / 16;
        const color = new THREE.Color(
          z < 2 ? 0xbab294 : slope > 0.8 ? 0x8f8c7c : 0x82945c,
        );
        colors.push(color.r, color.g, color.b);
        if (x < size - 1 && y < size - 1) {
          const a = y * size + x;
          indices.push(a, a + 1, a + size, a + 1, a + size + 1, a + size);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.ground.geometry = geo;
    this.ground.material =
      material ??
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
      });
    this.setOverlay(this.overlayMode ?? 0).catch(error => console.error(error));
    this.ground.position.z = 0;
    if (!this.water) {
      this.water = new THREE.Mesh(
        new THREE.PlaneGeometry(2048, 2048),
        new THREE.MeshStandardMaterial({
          color: 0x387f95,
          transparent: true,
          opacity: 0.82,
          roughness: 0.3,
          metalness: 0.12,
        }),
      );
      this.water.position.z = 0.02;
      this.scene.add(this.water);
    }
    const edge = [];
    for (let side = 0; side < 4; side++)
      for (let i = 0; i <= 256; i++) {
        const t = -1024 + i * 8,
          [x, y] = [
            [-1024, t],
            [t, 1024],
            [1024, -t],
            [-t, -1024],
          ][side];
        edge.push(
          new THREE.Vector3(x, y, Math.max(0.08, terrain.height(x, y) + 0.2)),
        );
      }
    this.boundary.geometry.dispose();
    this.boundary.geometry = new THREE.BufferGeometry().setFromPoints(edge);
    this.boundary.computeLineDistances();
    const road = roads[Math.floor(roads.length / 2)],
      x = road?.b.x ?? 0,
      y = road?.b.y ?? 0,
      z = terrain.height(x, y);
    this.controls.target.set(x, y, z);
    this.camera.position.set(x + 390, y - 560, z + 430);
    this.controls.update();
    this.lastRevision = -1;
    this.roadKey = null;
    this.lotKey = null;
    this.dirty = true;
    this.clear(this.ghost);
    this.ghostKey = null;
    this.placementPreview.group.visible = false;
  }
  async load() {
    this.roadTypes = await (
      await fetch(assetUrl("./assets/roads/catalog.json"))
    ).json();
    this.drawingRules=await (await fetch(assetUrl("./assets/roads/drawing-runtime.json"))).json();
    this.trafficRules = await (
      await fetch(assetUrl("./assets/roads/traffic-runtime.json"))
    ).json();
    const secondaryResponse = await fetch(assetUrl("./assets/rules/secondary-runtime.json"));
    if (!secondaryResponse.ok) throw Error("Original secondary visual table could not load");
    const secondary = await secondaryResponse.json();
    this.secondaryModels = new Map(this.catalog.map(asset =>
      [asset.id, secondaryVisuals(asset,this.catalog,secondary)]));
    this.lotDefinitions = await (await fetch(assetUrl("./assets/lots/catalog.json"))).json();
    const helper = await (await fetch(assetUrl("./assets/"+this.lotDefinitions.shader.file))).text();
    this.lotMaterials = new Map();
    this.lotShader = helper;
    this.buildingNormalShader=await(await fetch(assetUrl("./assets/materials/building-normal.glsl"))).text();
    this.zoneMaterials=new Map();
    this.pendingLotMaterials = new Map();
    this.pendingModels = new Map();
    this.pendingAssets = new Map();
    await Promise.all(this.catalog.filter(asset=>!asset.lazy).map(asset=>this.loadLotMaterial(asset.id)));
    this.roadMaterials = new Map();
    const textures = new Set(
      Object.values(this.roadTypes.paths).flatMap((p) =>
        p.ribbons.map((r) => r.texture),
      ),
    );
    if(this.roadTypes.junctionSurface){textures.add(this.roadTypes.junctionSurface.texture);textures.add(this.roadTypes.junctionSurface.streetTexture)}
    await Promise.all(
      [...textures].map(async (id) => {
        const texture = await new THREE.TextureLoader().loadAsync(
          assetUrl(`./assets/roads/${this.roadTypes.textures[id].file}`),
        );
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapT = THREE.RepeatWrapping;
        if([this.roadTypes.junctionSurface?.texture,this.roadTypes.junctionSurface?.streetTexture].includes(id))texture.wrapS=THREE.RepeatWrapping;
        texture.anisotropy = Math.min(
          4,
          this.renderer.capabilities.getMaxAnisotropy(),
        );
        this.roadMaterials.set(
          id,
          new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 1,
            side: THREE.DoubleSide,
          }),
        );
      }),
    );
    this.roadKey = null;
    this.lastRevision = -1;
    await Promise.all(this.catalog.filter(asset=>!asset.lazy).map(asset=>this.loadModel(asset)));
    this.assetsReady = true;
    this.lastRevision = -1;
    this.lotKey = null;
    this.dirty = true;
  }
  async loadModel(a) {
    if(this.models.has(a.model))return this.models.get(a.model);
    if(this.pendingModels.has(a.model))return this.pendingModels.get(a.model);
    const pending=(async()=>{
      const r = await fetch(assetUrl(`./assets/${a.model}`));
      if (!r.ok) throw Error(`Missing model ${a.model}`);
      const data = await r.json();
      const group = new THREE.Group();
      for (const m of data) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(m.position, 3),
        );
        geo.setIndex(m.indices);
        if (m.normal.length === m.position.length)
          geo.setAttribute(
            "normal",
            new THREE.Float32BufferAttribute(m.normal, 3),
          );
        else geo.computeVertexNormals();
        if (m.uv.length === (m.position.length / 3) * 2)
          geo.setAttribute("uv", new THREE.Float32BufferAttribute(m.uv, 2));
        geo.setAttribute(
          "scTop",
          new THREE.Float32BufferAttribute(
            m.topuv.length
              ? m.topuv
              : new Array((m.position.length / 3) * 2).fill(0),
            2,
          ),
        );
        geo.setAttribute(
          "scColumn",
          new THREE.Float32BufferAttribute(
            m.columns.length
              ? m.columns
              : new Array(m.position.length / 3).fill(0),
            1,
          ),
        );
        const mat = await this.material(m.textures);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      this.models.set(a.model, group);
      return group;
    })();
    this.pendingModels.set(a.model,pending);
    return pending;
  }
  async loadLotMaterial(id) {
    if(this.lotMaterials.has(id))return this.lotMaterials.get(id);
    if(this.pendingLotMaterials.has(id))return this.pendingLotMaterials.get(id);
    const pending=(async()=>{
      const definition=this.lotDefinitions.assets[id];
      if(!definition)throw Error('Missing original lot surface');
      const [atlas,mask,normals]=await Promise.all([this.texture(this.lotDefinitions.images[definition.atlas]),this.texture(this.lotDefinitions.images[definition.mask]),this.texture(this.lotDefinitions.images[definition.normal])]);
      normals.colorSpace=THREE.NoColorSpace;
      atlas.colorSpace=THREE.SRGBColorSpace;
      mask.colorSpace=THREE.NoColorSpace;mask.minFilter=mask.magFilter=THREE.LinearFilter;mask.generateMipmaps=false;mask.needsUpdate=true;
      const material=lotMaterial(definition,atlas,mask,this.lotShader,normals);
      this.lotMaterials.set(id,material);
      return material;
    })();
    this.pendingLotMaterials.set(id,pending);
    return pending;
  }
  assetReady(asset) {
    return this.models.has(asset.model)&&this.lotMaterials.has(asset.id)&&
      (this.secondaryModels.get(asset.id)??[]).every(child=>this.models.has(this.catalog.find(a=>a.id===child.asset)?.model));
  }
  prepareAsset(asset) {
    if(this.assetReady(asset))return Promise.resolve(asset);
    if(this.pendingAssets.has(asset.id))return this.pendingAssets.get(asset.id);
    const pending=Promise.all([this.loadModel(asset),this.loadLotMaterial(asset.id),
      ...(this.secondaryModels.get(asset.id)??[]).map(child=>{
        const definition=this.catalog.find(a=>a.id===child.asset);
        if(!definition)throw Error('Missing original attached building');
        return this.loadModel(definition);
      })]).then(()=>{
        this.lastRevision=-1;this.lotKey=null;this.ghostKey=null;this.dirty=true;return asset;
      });
    this.pendingAssets.set(asset.id,pending);
    return pending;
  }
  async texture(desc) {
    if (!desc?.file) return null;
    if (this.textureCache.has(desc.file))
      return this.textureCache.get(desc.file);
    const p = new Promise((resolve, reject) =>
      new THREE.TextureLoader().load(
        assetUrl(`./assets/${desc.file}`),
        (t) => {
          t.flipY = false;
          t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
          t.anisotropy = Math.min(
            8,
            this.renderer.capabilities.getMaxAnisotropy(),
          );
          t.needsUpdate = true;
          resolve(t);
        },
        undefined,
        reject,
      ),
    );
    this.textureCache.set(desc.file, p);
    return p;
  }
  async material(slots) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.87,
      side: THREE.DoubleSide,
    });
    const params = slots["0"];
    const normalBinding={value:null};this.buildingNormalBindings.set(mat,normalBinding);
    const [tint, palette, facadeNormal] = await Promise.all([
      this.texture(slots["1"]),
      this.texture(slots["4"]),
      this.texture(slots["2"]),
    ]);
    if (params?.values && tint && palette) {
      if(facadeNormal){normalBinding.value=facadeNormal;facadeNormal.colorSpace=THREE.NoColorSpace;mat.normalMap=facadeNormal;mat.userData.nativeBuildingNormals=true;}
      const data = new THREE.DataTexture(
        new Float32Array(params.values),
        params.width,
        params.height,
        THREE.RGBAFormat,
        THREE.FloatType,
      );
      data.minFilter = data.magFilter = THREE.NearestFilter;
      data.needsUpdate = true;
      palette.minFilter = palette.magFilter = THREE.NearestFilter;
      palette.generateMipmaps = false;
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, {
          scParams: { value: data },
          scTint: { value: tint },
          scPalette: { value: palette },
          scCols: { value: params.width },
          scBuildingNormalAtlas:normalBinding,
        });
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>\nattribute vec2 scTop;attribute float scColumn;varying vec2 scUv;varying vec2 scTopUv;varying float scCol;`,
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>\nscUv=uv;scTopUv=scTop;scCol=scColumn;`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>\nuniform sampler2D scBuildingNormalAtlas;${this.buildingNormalShader}\nvec4 sampleNormalRegion(vec2 uv,vec4 r){vec2 sz=vec2(textureSize(scBuildingNormalAtlas,0));vec2 halfPixel=.5/sz;vec2 lo=min(r.zw,r.zw+r.xy)+min(halfPixel,abs(r.xy)*.5);vec2 hi=max(r.zw,r.zw+r.xy)-min(halfPixel,abs(r.xy)*.5);return textureGrad(scBuildingNormalAtlas,clamp(fract(uv)*r.xy+r.zw,lo,hi),dFdx(uv)*r.xy,dFdy(uv)*r.xy);}\nuniform sampler2D scParams,scTint,scPalette;uniform float scCols;varying vec2 scUv,scTopUv;varying float scCol;\nvec4 sampleRegion(vec2 uv,vec4 r){vec2 sz=vec2(textureSize(scTint,0));vec2 halfPixel=.5/sz;vec2 lo=min(r.zw,r.zw+r.xy)+min(halfPixel,abs(r.xy)*.5);vec2 hi=max(r.zw,r.zw+r.xy)-min(halfPixel,abs(r.xy)*.5);return textureGrad(scTint,clamp(fract(uv)*r.xy+r.zw,lo,hi),dFdx(uv)*r.xy,dFdy(uv)*r.xy);}`,
          )
          .replace(
            "#include <map_fragment>",
            `float col=(floor(scCol+.1)+.5)/scCols;vec4 pal=texture2D(scParams,vec2(col,.125));vec4 base=texture2D(scParams,vec2(col,.375));vec4 top=texture2D(scParams,vec2(col,.625));vec4 room=texture2D(scParams,vec2(col,.875));vec4 b=sampleRegion(scUv,base);if(b.a<.5)discard;vec2 sub=b.rg*vec2(1./512.,1./16.)+vec2(1./1024.,1./32.);vec3 rgb=texture2D(scPalette,vec2(pal.x+sub.x,sub.y)).rgb*b.b*2.;float scFacadeBlend=0.0;vec2 scFacadeUv=vec2(0.0);if(abs(top.x)>0.000001&&abs(top.y)>0.000001){vec2 t=fract(scTopUv)*(1.+room.xy)-room.xy*.5;if(all(greaterThanEqual(t,vec2(0)))&&all(lessThanEqual(t,vec2(1)))){vec4 v=textureGrad(scTint,t*top.xy+top.zw,dFdx(scTopUv)*top.xy,dFdy(scTopUv)*top.xy);scFacadeBlend=v.a;scFacadeUv=t;vec2 s=v.rg*vec2(1./512.,1./16.)+vec2(1./1024.,1./32.);rgb=mix(rgb,texture2D(scPalette,vec2(pal.y+s.x,s.y)).rgb*v.b*2.,v.a);}}diffuseColor.rgb*=rgb;`,
          );
        if(facadeNormal)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`vec4 scBaseNormal=sampleNormalRegion(scUv,base);vec2 scTopDdx=dFdx(scTopUv)*top.xy,scTopDdy=dFdy(scTopUv)*top.xy;vec4 scTopNormal=scBaseNormal;if(scFacadeBlend>0.0)scTopNormal=textureGrad(scBuildingNormalAtlas,scFacadeUv*top.xy+top.zw,scTopDdx,scTopDdy);vec3 scDetailNormal=scBuildingNormal(scBaseNormal,scTopNormal,scFacadeBlend);vec3 scDp1=dFdx(-vViewPosition),scDp2=dFdy(-vViewPosition),scP2=cross(scDp2,normal),scP1=cross(normal,scDp1);vec2 scDu1=dFdx(scUv),scDu2=dFdy(scUv);vec3 scT=scP2*scDu1.x+scP1*scDu2.x,scB=scP2*scDu1.y+scP1*scDu2.y;float scFrameLength=max(dot(scT,scT),dot(scB,scB));if(scFrameLength>1e-12)normal=normalize((scT*scDetailNormal.x+scB*scDetailNormal.y)*inversesqrt(scFrameLength)+normal*scDetailNormal.z);`);
      };
      mat.customProgramCacheKey = () => `sc-building-${params.width}-original-normals-v2`;
    } else {
      const base = await this.texture(slots["0"]);
      if (base) {
        mat.map = base;
        mat.map.colorSpace = THREE.SRGBColorSpace;
      }
    }
    return mat;
  }
  worldAt(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      (-(clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.ray.setFromCamera(this.pointer, this.camera);
    if (this.terrain) {
      const point = this.terrain.intersectRay(
        this.ray.ray.origin,
        this.ray.ray.direction,
      );
      return point ? new THREE.Vector3(point.x, point.y, point.z) : null;
    }
    return this.ray.ray.intersectPlane(this.plane, new THREE.Vector3());
  }
  clear(group) {
    if(group===this.lots){this.lotKey=null;this.lastRevision=-1;}
    this.dirty = true;
    while (group.children.length) {
      const o = group.children.pop();
      o.parent = null;
      if(o.name==='lot-render-entry')this.clear(o);
      if (o.userData.ephemeral)
        o.traverse((c) => {
          c.geometry?.dispose();
          if (c.material && !c.userData.shared) c.material.dispose();
        });
    }
  }
  roadMesh(a, b, width = 8, color = 0x72736c, z = 0.1) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(len, width, Math.max(1, Math.ceil(len / 8)), 1),
      new THREE.MeshStandardMaterial({ color, roughness: 1 }),
    );
    mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, z);
    mesh.rotation.z = Math.atan2(dy, dx);
    if (this.terrain) {
      const positions = mesh.geometry.attributes.position,
        c = Math.cos(mesh.rotation.z),
        s = Math.sin(mesh.rotation.z);
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i),
          y = positions.getY(i);
        positions.setZ(
          i,
          this.terrain.height(
            mesh.position.x + x * c - y * s,
            mesh.position.y + x * s + y * c,
          ),
        );
      }
      mesh.geometry.computeVertexNormals();
    }
    mesh.receiveShadow = true;
    mesh.userData.ephemeral = true;
    return mesh;
  }
  batchRoads(meshes) {
    const positions = [],
      normals = [],
      uv = [],
      indices = [];
    let offset = 0;
    const material = meshes[0].material;
    for (const mesh of meshes) {
      mesh.updateMatrix();
      mesh.geometry.applyMatrix4(mesh.matrix);
      const geometry = mesh.geometry;
      for (const value of geometry.attributes.position.array)
        positions.push(value);
      for (const value of geometry.attributes.normal.array) normals.push(value);
      for (const value of geometry.attributes.uv.array) uv.push(value);
      for (const value of geometry.index.array) indices.push(value + offset);
      offset += geometry.attributes.position.count;
      geometry.dispose();
      if (mesh.material !== material) mesh.material.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normals, 3),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.userData.ephemeral = true;
    return mesh;
  }
  lotSurface(lot,zone=false) {
    const definition=this.lotDefinitions?.assets[lot.asset];let material=this.lotMaterials?.get(lot.asset);
    if(zone&&definition&&material){if(!this.zoneMaterials.has(lot.asset)){const sourceMaterial=material,zoneMaterial=sourceMaterial.clone(),baseHook=sourceMaterial.onBeforeCompile;zoneMaterial.onBeforeCompile=(shader,renderer)=>{baseHook.call(zoneMaterial,shader,renderer);shader.uniforms.scLotZoneColor={value:new THREE.Color(colors[lot.category])};shader.fragmentShader=shader.fragmentShader.replace('uniform float scLotTile;','uniform float scLotTile;uniform vec3 scLotZoneColor;').replace('diffuseColor.rgb=scLotColor.rgb;','scLotColor.rgb=mix(scLotColor.rgb,scLotZoneColor,.30);scLotColor.a=max(scLotColor.a,.32);diffuseColor.rgb=scLotColor.rgb;');};zoneMaterial.customProgramCacheKey=()=>sourceMaterial.customProgramCacheKey()+'-zoned-ground-v1';zoneMaterial.userData.nativeZoneTextures=true;this.zoneMaterials.set(lot.asset,zoneMaterial);}material=this.zoneMaterials.get(lot.asset);}
    if(!definition||!material)throw Error("Missing original lot surface");
    const [width,height]=definition.size,angle=lot.angle||0,c=Math.cos(angle),s=Math.sin(angle);
    const [ox,oy]=definition.offset;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height,Math.max(1,Math.ceil(width/8)),Math.max(1,Math.ceil(height/8))),material);
    mesh.position.set(lot.x+ox*c-oy*s,lot.y+ox*s+oy*c,.06);mesh.rotation.z=angle;
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i);
      positions.setZ(i,this.terrain?.height(mesh.position.x+x*c-y*s,mesh.position.y+x*s+y*c)||0);
    }
    mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
    mesh.receiveShadow=true;mesh.userData.ephemeral=true;mesh.userData.shared=true;mesh.userData.lotSurface=lot.asset;
    return mesh;
  }
  rectangle(lot, color, opacity = 0.4) {
    const size=this.catalog.find(asset=>asset.id===lot.asset)?.size,
      [width,height]=size??[lot.w,lot.h],angle=size?(lot.angle||0):0,c=Math.cos(angle),s=Math.sin(angle);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(
        width,
        height,
        Math.max(1, Math.ceil(width / 8)),
        Math.max(1, Math.ceil(height / 8)),
      ),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
    mesh.position.set(lot.x, lot.y, 0.25);
    mesh.rotation.z=angle;
    if (this.terrain) {
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++)
        positions.setZ(
          i,
          this.terrain.height(
            lot.x + positions.getX(i)*c-positions.getY(i)*s,
            lot.y + positions.getX(i)*s+positions.getY(i)*c,
          ),
        );
    }
    mesh.userData.ephemeral = true;
    return mesh;
  }
  sync(city) {
    this.currentCity=city;
    if (this.lastRevision === city.revision) return;
    if (this.assetsReady && this.cityActive) {
      this.lotTrees.sync(city,this.terrain);
      this.windRotors.sync(city,this.terrain,this.secondaryModels);
    }
    this.lastRevision = city.revision;
    const roadKey = JSON.stringify(city.roads),
      lotKey = JSON.stringify(
        city.lots.map((l) => [
          l.id,
          l.asset,
          l.x,
          l.y,
          l.w,
          l.h,
          l.angle,
          l.category,
          l.grown,
        ]),
      );
    if (roadKey === this.roadKey && lotKey === this.lotKey) return;
    this.dirty = true;
    this.renderer.shadowMap.needsUpdate = true;
    if (roadKey !== this.roadKey) {
      this.roadKey = roadKey;
      this.clear(this.roads);
      const batches = [[], [], []];
      const surfaces = roadSurfaces(
        city.roads,
        this.roadTypes,
        (x, y) => this.terrain?.height(x, y) || 0,
        this.roadProjection,
        city.roadNetwork,
      );
      for (const [texture, batch] of surfaces.batches) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(batch.positions, 3),
        );
        geometry.setAttribute(
          "uv",
          new THREE.Float32BufferAttribute(batch.uv, 2),
        );
        geometry.setIndex(batch.indices);
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, this.roadMaterials.get(texture));
        mesh.receiveShadow = true;
        mesh.userData.ephemeral = true;
        mesh.userData.shared = true;
        this.roads.add(mesh);
      }
      for (const r of surfaces.fallback) {
        batches[0].push(this.roadMesh(r.a, r.b, 11, 0xa8a79a, 0.02));
        batches[1].push(this.roadMesh(r.a, r.b, 8, 0x666964, 0.08));
        if (!r.gateway) {
          const line = this.roadMesh(r.a, r.b, 0.18, 0xc8ba7a, 0.09);
          batches[2].push(line);
        }
      }
      for (const batch of batches)
        if (batch.length) this.roads.add(this.batchRoads(batch));
    }
    if (lotKey !== this.lotKey) {
      const rebuildAll=this.lotKey===null;
      this.lotKey = lotKey;
      this.lotEntries??=new Map();
      const live=new Set(city.lots.map(l=>l.id));
      for(const [id,entry]of this.lotEntries)if(!live.has(id)){this.clear(entry.group);this.lots.remove(entry.group);this.lotEntries.delete(id);}

      for (const l of city.lots) {
        const key=JSON.stringify([l.asset,l.x,l.y,l.w,l.h,l.angle,l.category,l.grown]),previous=this.lotEntries.get(l.id);
        if(!rebuildAll&&previous?.key===key&&previous.group.parent===this.lots)continue;
        if(previous){this.clear(previous.group);this.lots.remove(previous.group);}
        const entryGroup=new THREE.Group();entryGroup.name='lot-render-entry';entryGroup.userData.lotId=l.id;
        this.lotEntries.set(l.id,{key,group:entryGroup});this.lots.add(entryGroup);

        if (l.grown && !this.assetsReady) continue;
        const a = city.asset(l);
        if(l.grown&&!this.assetReady(a)){
          if(!this.pendingAssets.has(a.id))void this.prepareAsset(a).catch(error=>console.warn('Building unavailable',error));
          entryGroup.add(this.rectangle(l,colors[l.category]??0x9ca9a1,.16));
          continue;
        }
        if(!l.grown&&!this.lotMaterials?.has(l.asset)){if(!this.pendingLotMaterials?.has(l.asset))void this.loadLotMaterial(l.asset).then(()=>{this.lastRevision=-1;this.lotKey=null;this.dirty=true;});entryGroup.add(this.rectangle(l,colors[l.category],.32));}
        else entryGroup.add(this.lotSurface(l,!l.grown));
        if (!l.grown) continue;
        const template = this.models.get(a.model);
        if (!template) continue;
        const root = new THREE.Group();
        root.position.set(
          l.x,
          l.y,
          (this.terrain?.height(l.x, l.y) || 0) + 0.15,
        );
        root.rotation.z = l.angle;
        const building = template.clone();
        building.applyMatrix4(unitPlacementMatrix(a));
        root.add(building);
        for (const child of this.secondaryModels.get(a.id) ?? []) {
          const definition = this.catalog.find(asset => asset.id === child.asset);
          const model = this.models.get(definition.model)?.clone();
          if (!model) throw Error("Missing original secondary unit model");
          model.matrix.fromArray(child.matrix);
          model.matrixAutoUpdate = false;
          model.userData.secondaryUnit = child.asset;
          model.userData.connectedToPrimary = child.connected;
          root.add(model);
        }
        root.userData.lotId = l.id;
        entryGroup.add(root);
      }
    }
  }
  showConstructionGrid(frame,point){
    if(!frame){if(this.constructionGrid?.visible){this.constructionGrid.visible=false;this.dirty=true;}return;}
    const centre=snapInFrame(point,frame),key=JSON.stringify([frame,centre]);
    if(!this.constructionGrid){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(constructionGrid(frame,centre,(x,y)=>this.terrain?.height(x,y)||0),3));this.constructionGrid=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xe0f6ee,transparent:true,opacity:.24,depthWrite:false}));this.constructionGrid.name='construction-snapping-grid';this.constructionGrid.frustumCulled=false;this.scene.add(this.constructionGrid);}
    if(this.constructionGridKey!==key){this.constructionGridKey=key;this.constructionGrid.geometry.attributes.position.array.set(constructionGrid(frame,centre,(x,y)=>this.terrain?.height(x,y)||0));this.constructionGrid.geometry.attributes.position.needsUpdate=true;this.dirty=true;}
    if(!this.constructionGrid.visible){this.constructionGrid.visible=true;this.dirty=true;}
  }
  showGhost(lot, valid = true, road = null,clearance=null) {
    const key = JSON.stringify([lot?.x, lot?.y, lot?.w, lot?.h, lot?.asset, lot?.angle,
      this.assetsReady, !!this.windRotors.template, valid, road,clearance?.clearedLots?.map(l=>[l.id,l.x,l.y,l.w,l.h,l.angle]),clearance?.clearedRoads?.map(r=>[r.id,r.a,r.b])]);
    if (this.ghostKey === key) return;
    this.ghostKey = key;
    this.clear(this.ghost);
    this.dirty = true;
    this.placementPreview.group.visible = false;
    for(const old of clearance?.clearedLots??[]){const mark=this.rectangle(old,0xff593f,.4);mark.name='auto-demolish-lot';mark.material.depthTest=false;mark.renderOrder=100;this.ghost.add(mark);}
    for(const old of clearance?.clearedRoads??[]){const mark=this.roadMesh(old.a,old.b,roadWidth(this.roadTypes,old),0xff593f,1);mark.name='auto-demolish-road';mark.material.transparent=true;mark.material.opacity=.4;mark.material.depthWrite=false;mark.material.depthTest=false;mark.renderOrder=100;this.ghost.add(mark);}
    if (road) {
      if(road.segments){for(const segment of road.segments)this.ghost.add(this.roadMesh(segment.a,segment.b,road.width??9,valid?0x93e8d7:0xf27b6b,1));return;}
      if(road.points){for(let i=1;i<road.points.length;i++)this.ghost.add(this.roadMesh(road.points[i-1],road.points[i],road.width??9,valid?0x93e8d7:0xf27b6b,1));return;}
      this.ghost.add(
        this.roadMesh(road.a, road.b, road.width ?? 9, valid ? 0x93e8d7 : 0xf27b6b, 1),
      );
      return;
    }
    if (!lot) return;
    this.ghost.add(this.rectangle(lot, valid ? 0xe1fff2 : 0xf87169, 0.65));
    if (this.assetsReady && this.cityActive) {
      this.placementPreview.update(lot, valid, {
        catalog:this.catalog, models:this.models, secondary:this.secondaryModels,
        rotor:this.windRotors.template, height:(x,y)=>this.terrain?.height(x,y)||0,
      });
      if (lot.category === 'power' && !this.windRotors.template) void this.windRotors.load();
    }
  }
  pan(dx, dy) {
    if (!dx && !dy) return;
    const direction = new THREE.Vector3();
    this.camera.getWorldDirection(direction);
    direction.z = 0;
    direction.normalize();
    const right = new THREE.Vector3()
      .crossVectors(direction, this.camera.up)
      .normalize();
    const delta = right.multiplyScalar(dx).add(direction.multiplyScalar(dy));
    this.camera.position.add(delta);
    this.controls.target.add(delta);
    this.controls.target.x = THREE.MathUtils.clamp(
      this.controls.target.x,
      -1050,
      1050,
    );
    this.controls.target.y = THREE.MathUtils.clamp(
      this.controls.target.y,
      -1050,
      1050,
    );
  }
  render(now=performance.now()) {
    this.controls.update();
    this.updateNativeTraffic();
    if (!this.drawCadence.due(now,this.dirty)) return;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  }
  updateNativeTraffic(){
    const source=this.cityActive?this.currentCity?.nativeTraffic:null;
    if(source!==this.nativeTrafficOwner){this.clearNativeCars();for(const entry of this.nativeTrafficRenderers.values())entry.error=null;this.nativePedestrianRenderer?.clear();this.nativeTrafficOwner=source;this.nativeTrafficError=null;this.nativePedestrianError=null;this.dirty=true;}
    if(typeof source?.carScenes==='function')this.updateNativeCarScenes(source.carScenes());
    else this.updateNativeCars(source?.carScene?.()??null);
    this.updateNativePedestrians(source?.pedestrianScene?.()??null);
  }
  updateNativeCars(state){
    //The older single-scene API explicitly describes the ordinary worker car.
    this.updateNativeCarScenes(state===null?[]:[{...state,appearanceKey:state.appearanceKey??'40e0c600:66b91bdf'}]);
  }
  clearNativeCars(){
    for(const {renderer}of this.nativeTrafficRenderers.values())if(renderer){renderer.clear();renderer.group.visible=false;}
  }
  updateNativeCarScenes(states){
    if(!Array.isArray(states)||states.length>32)throw Error('Native traffic world must supply its owned appearance scenes');
    const active=new Set();
    for(const state of states){
      if(typeof state?.appearanceKey!=='string'||!Array.isArray(state.visibleIds)||!Number.isInteger(state.entryIndex)||state.entryIndex<0)throw Error('Exact native appearance identity and entry scene required');
      const key=state.appearanceKey+'#'+state.entryIndex;if(active.has(key))throw Error('Duplicate native appearance/entry scene');active.add(key);
      let entry=this.nativeTrafficRenderers.get(key);
      if(!entry){entry={renderer:null,loading:null,error:null};this.nativeTrafficRenderers.set(key,entry);}
      if(!state.visibleIds.length){if(entry.renderer?.group.visible){entry.renderer.clear();entry.renderer.group.visible=false;this.dirty=true;}continue;}
      if(!entry.renderer){
        if(!entry.loading&&!entry.error){
          entry.loading=import('./vehicle-renderer.js').then(({OriginalCarRenderer})=>OriginalCarRenderer.load({appearanceKey:state.appearanceKey,assetUrl,onChange:()=>{this.dirty=true;this.renderer.shadowMap.needsUpdate=true;}})).then(renderer=>{
            entry.renderer=renderer;this.scene.add(renderer.group);renderer.group.visible=false;
            if(state.appearanceKey==='40e0c600:66b91bdf')this.nativeTrafficRenderer=renderer;
            this.dirty=true;
          }).catch(error=>{entry.error=error;this.nativeTrafficError=error;console.error('Original traffic appearance could not load',state.appearanceKey,error);}).finally(()=>{entry.loading=null;});
        }
        continue;
      }
      entry.renderer.group.visible=true;
      //Only already-owned source records enter these original appearance
      //consumers. No common entry is rewritten to stand in for another model.
      if(entry.renderer.update(state,this.camera.position)){this.dirty=true;this.renderer.shadowMap.needsUpdate=true;}
    }
    for(const[key,entry]of this.nativeTrafficRenderers)if(!active.has(key)&&entry.renderer?.group.visible){entry.renderer.clear();entry.renderer.group.visible=false;this.dirty=true;}
  }
  updateNativePedestrians(state){
    if(state!==null&&!Array.isArray(state.outputs))throw Error('Owned native pedestrian scene outputs required');
    if(state===null||!state.outputs.length){if(this.nativePedestrianRenderer?.group.visible){this.nativePedestrianRenderer.clear();this.nativePedestrianRenderer.group.visible=false;this.dirty=true;}return;}
    if(!Number.isFinite(state.animationClock)||state.animationClock<0)throw Error('Native pedestrian outputs and explicit visual animation clock required');
    if(!this.nativePedestrianRenderer){
      if(!this.nativePedestrianLoad&&!this.nativePedestrianError){
        this.nativePedestrianLoad=import('./pedestrian-renderer.js').then(({OriginalPedestrianRenderer})=>{
          const renderer=new OriginalPedestrianRenderer({assetUrl,onChange:()=>{this.dirty=true;this.renderer.shadowMap.needsUpdate=true;},onError:error=>{this.nativePedestrianError=error;console.error('Original pedestrian renderer could not load',error);}});
          this.nativePedestrianRenderer=renderer;renderer.group.visible=false;this.scene.add(renderer.group);this.dirty=true;
        }).catch(error=>{this.nativePedestrianError=error;console.error('Original pedestrian renderer could not load',error);}).finally(()=>{this.nativePedestrianLoad=null;});
      }
      return;
    }
    this.nativePedestrianRenderer.group.visible=true;
    if(this.nativePedestrianRenderer.update(state,this.camera.position,state.animationClock)){this.dirty=true;this.renderer.shadowMap.needsUpdate=true;}
  }
}
