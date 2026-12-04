// Original vehicle paint blend and GA normal decode. Lighting is external.
vec3 scVehicleDiffuse(vec3 paint,vec4 diffuseTex){return mix(paint,diffuseTex.rgb,diffuseTex.a);}
vec3 scVehicleNormal(vec4 sampled){vec2 xy=sampled.ga*2.0-.9985;return vec3(xy,sqrt(clamp(1.0-dot(xy,xy),0.0,1.0)));}
