import * as THREE from 'three';
// App shader source simParticle palette lookup. Lighting is Three.js's native
// browser material, as with existing original-model rendering in this port.
const paletteShader=`
uniform sampler2D nativeBodyPalette;
uniform sampler2D nativeClothesPalette;
uniform vec2 nativeSourceSize;
varying vec2 vNativePalette;
vec4 nativeSimPalette(vec2 uv){
 vec2 inv=1.0/nativeSourceSize;uv-=.5*inv;vec2 mid=mod(uv,inv),base=uv-mid;
 vec4 coords=vec4(base,base+inv),info=vec4(mid,inv-mid);
 vec4 weights=info.xxzz*nativeSourceSize.x*info.ywyw*nativeSourceSize.y;
 vec4 bb=texture2D(map,coords.xy),bn=texture2D(map,coords.xw),nb=texture2D(map,coords.zy),nn=texture2D(map,coords.zw);
 vec4 alpha=vec4(nn.a,nb.a,bn.a,bb.a),pals=vec4(nn.g,nb.g,bn.g,bb.g),amounts=vec4(nn.r,nb.r,bn.r,bb.r);
 float opacity=dot(alpha,weights);weights=clamp(weights-(1.0-alpha),0.0,1.0);
 vec2 x=weights.x>weights.z?vec2(weights.x,pals.x):vec2(weights.z,pals.z);
 vec2 y=weights.y>weights.w?vec2(weights.y,pals.y):vec2(weights.w,pals.w);
 float paletteV=x.x>y.x?x.y:y.y;
 weights=clamp(weights-abs(pals-paletteV)*1024.0,0.0,1.0);
 weights/=max(dot(vec4(1.0),weights),1.e-10);
 vec4 body=texture2D(nativeBodyPalette,vec2(vNativePalette.x,paletteV));
 vec4 clothes=texture2D(nativeClothesPalette,vec2(vNativePalette.y,paletteV));
 return vec4(mix(body.rgb,clothes.rgb,clothes.a)*dot(amounts,weights),opacity);
}`;
export function originalPedestrianMaterial(source,normal,body,clothes){
 if(!source?.isTexture||!body?.isTexture||!clothes?.isTexture)throw Error('Original Sim source and palette textures required');
 const material=new THREE.MeshStandardMaterial({map:source,normalMap:normal??null,roughness:1,metalness:0,alphaTest:.3,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.uniforms.nativeBodyPalette={value:body};shader.uniforms.nativeClothesPalette={value:clothes};shader.uniforms.nativeSourceSize={value:new THREE.Vector2(source.image.width,source.image.height)};
  shader.vertexShader='attribute vec2 nativePalette;varying vec2 vNativePalette;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNativePalette=nativePalette;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+paletteShader).replace('#include <map_fragment>','diffuseColor*=nativeSimPalette(vMapUv);');
 };
 material.customProgramCacheKey=()=> 'original-sim-palette-1';return material;
}
