import { assetUrl } from "./assets.js";
import * as THREE from "three";
import { RESOURCE_MAPS, resourceMapLoader } from "./resource-maps.js";

/** Native shader subset: original diffuse faces and installed getGrassAmount core.
 * Noise/control masks, distant colour maps and original lighting remain incomplete.
 */
export async function terrainMaterial(layout, renderer, { detailTextures } = {}) {
  const { terrain, ecology, manifest, site } = layout;
  const ecoDescriptor = site.ecology || manifest.ecology,
    size = terrain.size,
    spacing = terrain.spacing;
  const loader = new THREE.TextureLoader();
  const details = detailTextures ?? await Promise.all(
    ["dirt", "grass", "cliff", "sand"].map(async (slot) => {
      const texture = await loader.loadAsync(
        assetUrl(
          `./assets/regions/${manifest.detailTextureBase || "cape-trinity"}/${manifest.detailTextures[slot]}`,
        ),
      );
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = Math.min(
        8,
        renderer.capabilities.getMaxAnisotropy(),
      );
      return texture;
    }),
  );
  if (ecology.byteLength !== ecoDescriptor.size ** 2 * 4)
    throw Error("Invalid original ecology field");
  const eco = new THREE.DataTexture(
    new Uint8Array(ecology),
    ecoDescriptor.size,
    ecoDescriptor.size,
    THREE.RGBAFormat,
  );
  eco.magFilter = eco.minFilter = THREE.LinearFilter;
  eco.generateMipmaps = false;
  eco.needsUpdate = true;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const wx = terrain.origin[0] + x * spacing,
        wy = terrain.origin[1] + y * spacing;
      const dx =
          (terrain.height(wx + spacing, wy) -
            terrain.height(wx - spacing, wy)) /
          (x === 0 || x === size - 1 ? spacing : spacing * 2),
        dy =
          (terrain.height(wx, wy + spacing) -
            terrain.height(wx, wy - spacing)) /
          (y === 0 || y === size - 1 ? spacing : spacing * 2),
        length = Math.hypot(dx, dy, 1),
        at = (y * size + x) * 4;
      pixels[at] = Math.round((0.5 - (dx / length) * 0.5) * 255);
      pixels[at + 1] = Math.round((0.5 - (dy / length) * 0.5) * 255);
      pixels[at + 2] = Math.round((0.5 + 0.5 / length) * 255);
      pixels[at + 3] = 255;
    }
  const normals = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  normals.magFilter = normals.minFilter = THREE.LinearFilter;
  normals.generateMipmaps = false;
  normals.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ roughness: 1 });
  material.name = "Recovered SimCity terrain diffuse";
  material.addEventListener("dispose", () => {
    for (const texture of [...(detailTextures ? [] : details), eco, normals]) texture.dispose();
  });
  material.userData.sourceTextures = manifest.detailTextures;
  material.userData.detailTextures = details;
  material.userData.initialWind = site.initialWind;
  const overlay = { value: 0 };
  const resourceTexture = { value: eco }, resourceHigh = { value: new THREE.Color() };
  const resourceTextures = new Map();
  let disposed = false, requestedMode = 0;
  const loadResource = resourceMapLoader(layout, async file => {
    const response = await fetch(assetUrl(`./assets/regions/${layout.manifest.id}/${file}`));
    if (!response.ok) throw Error("Original resource map could not load");
    return response.arrayBuffer();
  });
  material.addEventListener("dispose", () => {
    disposed = true;
    for (const texture of resourceTextures.values()) texture.dispose();
    resourceTextures.clear();
  });
  material.userData.selectOverlay = async mode => {
    requestedMode = mode;
    overlay.value = mode < 4 ? mode : 0;
    if (mode < 4) return;
    const field = await loadResource(mode);
    if (disposed || requestedMode !== mode) return;
    if (!resourceTextures.has(mode)) {
      const texture = new THREE.DataTexture(field.pixels, field.size, field.size, THREE.RedFormat);
      texture.magFilter = texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      resourceTextures.set(mode, texture);
    }
    resourceTexture.value = resourceTextures.get(mode);
    resourceHigh.value.set(RESOURCE_MAPS[mode].color);
    material.userData.resourceRange = [field.minimum, field.maximum];
    overlay.value = mode;
  };
  material.userData.overlayUniform = overlay;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      scOverlay: overlay,
      scResource: resourceTexture,
      scResourceHigh: resourceHigh,
      scDirt: { value: details[0] },
      scGrass: { value: details[1] },
      scCliff: { value: details[2] },
      scSand: { value: details[3] },
      scEco: { value: eco },
      scNormals: { value: normals },
      scEcoInfo: {
        value: new THREE.Vector4(
          ...ecoDescriptor.origin,
          ecoDescriptor.size * ecoDescriptor.spacing,
          ecoDescriptor.size * ecoDescriptor.spacing,
        ),
      },
      scNormalInfo: {
        value: new THREE.Vector4(...terrain.origin, spacing, size),
      },
      scOrigin: {
        value: new THREE.Vector3(site.origin[0], site.origin[1], manifest.seaZ),
      },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 scWorld;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nscWorld=(modelMatrix*vec4(transformed,1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 scWorld;
uniform sampler2D scDirt,scGrass,scCliff,scSand,scEco,scNormals;
uniform vec3 scOrigin;
uniform float scOverlay;
uniform sampler2D scResource;
uniform vec3 scResourceHigh;
vec3 scOverlayColor;
uniform vec4 scEcoInfo,scNormalInfo;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec2 ecoUV=clamp((scWorld.xy-scEcoInfo.xy)/scEcoInfo.zw,0.0,1.0);
vec3 ecoChannels=texture2D(scEco,ecoUV).rgb;
// Original ecology channels; this readable palette is a presentation choice.
float overlayAmount=scOverlay<1.5?ecoChannels.b:(scOverlay<2.5?ecoChannels.r:ecoChannels.g);
vec3 overlayHigh=scOverlay<1.5?vec3(0.08,0.55,1.0):(scOverlay<2.5?vec3(1.0,0.64,0.13):vec3(0.15,0.9,0.3));
if(scOverlay>3.5) {
  overlayAmount=texture2D(scResource,clamp((scWorld.xy+1024.0)/2048.0,0.0,1.0)).r;
  overlayHigh=scResourceHigh;
}
scOverlayColor=mix(vec3(0.045,0.065,0.085),overlayHigh,overlayAmount);
vec2 normalUV=clamp((scWorld.xy-scNormalInfo.xy+scNormalInfo.z*0.5)/(scNormalInfo.z*scNormalInfo.w),0.0,1.0);
vec3 terrainNormal=normalize(texture2D(scNormals,normalUV).rgb*2.0-1.0);
float flatness=clamp(terrainNormal.z,0.0,1.0);
flatness*=flatness;flatness*=flatness;flatness*=flatness;flatness*=flatness;
float grass=sqrt(max(0.0,ecoChannels.r*ecoChannels.b))*flatness;
// World projection and blend threshold follow the installed shader family.
// Detail periods are the recovered shared constants; distance blending is pending.
vec3 world=scWorld+scOrigin;
vec2 detailUV=world.xy/30.0;
vec3 ground=mix(texture2D(scDirt,detailUV).rgb,texture2D(scGrass,detailUV).rgb,grass);
float beach=clamp(0.3-scWorld.z,0.0,1.0);
ground=mix(ground,texture2D(scSand,detailUV).rgb,beach);
vec3 weights=max(abs(terrainNormal)-0.15,vec3(0.0));
weights/=max(dot(weights,vec3(1.0)),0.0001);
vec3 cliffX=texture2D(scCliff,world.yz/40.0).rgb;
vec3 cliffY=texture2D(scCliff,world.xz/40.0).rgb;
diffuseColor.rgb=ground*weights.z+cliffX*weights.x+cliffY*weights.y;
`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "if(scOverlay>0.5) outgoingLight=scOverlayColor;\n#include <opaque_fragment>",
    );
  };
  material.customProgramCacheKey = () => "simcity-original-terrain-v3";
  return material;
}
