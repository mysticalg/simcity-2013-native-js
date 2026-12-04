import * as THREE from 'three';

export function lotMaterial(definition, atlas, mask, helper) {
 const material=new THREE.MeshStandardMaterial({roughness:.94});
 material.name='Original SimCity lot surface';
 material.userData.nativeLot=true;
 material.onBeforeCompile=shader=>{
  const column=(rows,index)=>new THREE.Vector4(...rows.map(row=>row[index]));
  Object.assign(shader.uniforms,{
   scLotAtlas:{value:atlas},scLotMask:{value:mask},scLotTile:{value:definition.baseTile},
   scLotRepeat:{value:new THREE.Vector2(definition.size[0]/definition.period[0],definition.size[1]/definition.period[1])},
   scLotR:{value:column(definition.colors,0)},scLotG:{value:column(definition.colors,1)},scLotB:{value:column(definition.colors,2)},
   scLotBR:{value:column(definition.borders,0)},scLotBG:{value:column(definition.borders,1)},scLotBB:{value:column(definition.borders,2)},
   scLotWidths:{value:new THREE.Vector4(...definition.borderWidths)},
  });
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 scLotUV;').replace('#include <begin_vertex>','#include <begin_vertex>\nscLotUV=uv;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 scLotUV;
uniform sampler2D scLotAtlas,scLotMask;
uniform float scLotTile;
uniform vec2 scLotRepeat;
uniform vec4 scLotR,scLotG,scLotB,scLotBR,scLotBG,scLotBB,scLotWidths;
${helper}`).replace('#include <color_fragment>',`#include <color_fragment>
vec2 scCell=vec2(fract(scLotTile*.25),floor(scLotTile*.25)*.25);
vec4 scLotColor=texture2D(scLotAtlas,scCell+fract(scLotUV*scLotRepeat)*.25);
scLotColor.a=1.0;
float scOverlayMask=0.0;
addOverlay(texture2D(scLotMask,scLotUV),scLotUV,1.0,.5,scLotColor,scOverlayMask,scLotR,scLotG,scLotB,scLotBR,scLotBG,scLotBB,scLotWidths);
diffuseColor.rgb=scLotColor.rgb;
`);
 };
 material.customProgramCacheKey=()=> 'simcity-original-lot-sdf-v1';
 return material;
}
