import * as THREE from 'three';

export function lotMaterial(definition, atlas, mask, helper, normals) {
 const material=new THREE.MeshStandardMaterial({roughness:.94,normalMap:normals,transparent:true,depthWrite:false});
 material.name='Original SimCity lot surface';
 material.userData.nativeLot=true;
 material.userData.nativeLotNormals=true;
 material.onBeforeCompile=shader=>{
  const column=(rows,index)=>new THREE.Vector4(...rows.map(row=>row[index]));
  Object.assign(shader.uniforms,{
   scLotNormals:{value:normals},
   scLotMaskTexel:{value:new THREE.Vector2(1/mask.image.width,1/mask.image.height)},
   scLotColorIndices:{value:column(definition.colors,3)},scLotBorderIndices:{value:column(definition.borders,3)},
   scLotHeights:{value:new THREE.Vector4(...definition.colorHeights)},scLotBorderHeights:{value:new THREE.Vector4(...definition.borderHeights)},
   scLotAtlas:{value:atlas},scLotMask:{value:mask},scLotTile:{value:definition.baseTile},
   scLotRepeat:{value:new THREE.Vector2(definition.size[0]/definition.period[0],definition.size[1]/definition.period[1])},
   scLotR:{value:column(definition.colors,0)},scLotG:{value:column(definition.colors,1)},scLotB:{value:column(definition.colors,2)},
   scLotBR:{value:column(definition.borders,0)},scLotBG:{value:column(definition.borders,1)},scLotBB:{value:column(definition.borders,2)},
   scLotWidths:{value:new THREE.Vector4(...definition.borderWidths)},
  });
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 scLotUV;').replace('#include <begin_vertex>','#include <begin_vertex>\nscLotUV=uv;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 scLotUV;
uniform sampler2D scLotAtlas,scLotMask,scLotNormals;
uniform vec2 scLotMaskTexel;
uniform vec4 scLotColorIndices,scLotBorderIndices,scLotHeights,scLotBorderHeights;
uniform float scLotTile;
uniform vec2 scLotRepeat;
uniform vec4 scLotR,scLotG,scLotB,scLotBR,scLotBG,scLotBB,scLotWidths;
${helper}`).replace('#include <color_fragment>',`#include <color_fragment>
vec2 scCell=vec2(fract(scLotTile*.25),floor(scLotTile*.25)*.25);
vec2 scLotDdx=dFdx(scLotUV*scLotRepeat*.25),scLotDdy=dFdy(scLotUV*scLotRepeat*.25);
vec2 scLotBaseCoord=scCell+fract(scLotUV*scLotRepeat)*.25;
vec4 scLotColor=textureGrad(scLotAtlas,scLotBaseCoord,scLotDdx,scLotDdy);
vec4 scLotBaseNormalTexel=textureGrad(scLotNormals,scLotBaseCoord,scLotDdx,scLotDdy);
scLotColor.a=baseGetAlpha(scLotBaseNormalTexel,scLotBaseCoord,4.0,.47);
float scOverlayMask=0.0;
addOverlay(texture2D(scLotMask,scLotUV),scLotUV,1.0,.5,scLotColor,scOverlayMask,scLotR,scLotG,scLotB,scLotBR,scLotBG,scLotBB,scLotWidths);
diffuseColor.rgb=scLotColor.rgb;
diffuseColor.a*=scLotColor.a;
`).replace('#include <normal_fragment_maps>',`
vec4 scReliefMask=texture2D(scLotMask,scLotUV);
float scNormalIndex=scLotTile;
float scNormalAlpha=overlayGetAlphaAndIndex(scReliefMask,scLotUV,1.0,.5,scNormalIndex,scLotColorIndices,scLotBorderIndices,scLotWidths).x;
vec2 scNormalCell=vec2(fract(scNormalIndex*.25),floor(scNormalIndex*.25)*.25);
vec3 scOverlayNormal=texture2D(scLotNormals,scNormalCell+fract(scLotUV*scLotRepeat)*.25).xyz*2.0-.9985;
vec3 scBaseNormal=scLotBaseNormalTexel.xyz*2.0-.9985;
float scLeft=0.0,scRight=0.0,scUp=0.0,scDown=0.0;
overlayGetHeight(texture2D(scLotMask,scLotUV-vec2(scLotMaskTexel.x*.25,0.0)),scLotUV,7.0,.5,scLeft,scLotHeights,scLotBorderHeights,scLotWidths);
overlayGetHeight(texture2D(scLotMask,scLotUV+vec2(scLotMaskTexel.x*.25,0.0)),scLotUV,7.0,.5,scRight,scLotHeights,scLotBorderHeights,scLotWidths);
overlayGetHeight(texture2D(scLotMask,scLotUV-vec2(0.0,scLotMaskTexel.y*.25)),scLotUV,7.0,.5,scUp,scLotHeights,scLotBorderHeights,scLotWidths);
overlayGetHeight(texture2D(scLotMask,scLotUV+vec2(0.0,scLotMaskTexel.y*.25)),scLotUV,7.0,.5,scDown,scLotHeights,scLotBorderHeights,scLotWidths);
scOverlayNormal=normalize(scOverlayNormal+vec3(scLeft-scRight,scDown-scUp,0.0));
normal=normalize(tbn*mix(scBaseNormal,scOverlayNormal,scNormalAlpha));
`);
 };
 material.customProgramCacheKey=()=> 'simcity-original-lot-sdf-v3';
 return material;
}
