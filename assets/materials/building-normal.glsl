// Original normal atlas blend and decode; tangent frame is supplied by Three.js.
vec3 scBuildingNormal(vec4 base,vec4 top,float alpha){
 vec4 sampled=mix(base,top,alpha);
 return sampled.rgb*2.0-.9985;
}
