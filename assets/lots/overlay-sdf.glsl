float scLotSaturate(float x){return clamp(x,0.0,1.0);}
vec4 overlayGetAlphaAndIndex(vec4 pixelRGBA, vec2 texCoord, float blurWidth, float maskCenter, inout float index,
vec4 colorNormals, vec4 borderNormals, vec4 borderWidth)
{
vec2 width = fwidth(texCoord);  //abs(ddx(texCoord)) + abs(ddy(texCoord));
float lineEdge = blurWidth*max(width.x,width.y)*1.5;
vec4 maskCenters = maskCenter - borderWidth;
vec4 borderCenters = maskCenter + borderWidth;
vec4 masks = smoothstep(max(maskCenters-lineEdge,0.05),min(maskCenters+lineEdge,0.95),pixelRGBA.rgba);
vec4 borderMask = 1.0-smoothstep(max(borderCenters-lineEdge,0.05),min(borderCenters+lineEdge,0.95),pixelRGBA.rgba);
index = masks.x>0.5?(borderMask.x>0.5?borderNormals.x:colorNormals.x):index;
index = masks.y>0.5?(borderMask.y>0.5?borderNormals.y:colorNormals.y):index;
index = masks.z>0.5?(borderMask.z>0.5?borderNormals.z:colorNormals.z):index;
index = masks.w>0.5?(borderMask.w>0.5?borderNormals.w:colorNormals.w):index;
index = floor(index);
return vec4(scLotSaturate(dot(masks,vec4(1.0,1.0,1.0,1.0))));
}
void addOverlay(vec4 pixelRGBA, vec2 texCoord, float blurWidth, float maskCenter, inout vec4 lotColor, inout float overlayMask,
vec4 colorsR, vec4 colorsG, vec4 colorsB,
vec4 bordersR, vec4 bordersG, vec4 bordersB, vec4 borderWidth)
{
vec2 width = fwidth(texCoord);  //abs(ddx(texCoord)) + abs(ddy(texCoord));
float lineEdge = blurWidth*max(width.x,width.y)*1.5;
vec4 maskCenters = vec4(maskCenter) - borderWidth;
vec4 borderCenters = maskCenter + borderWidth;
vec4 masks = smoothstep(max(maskCenters-lineEdge,0.05),min(maskCenters+lineEdge,0.95),pixelRGBA.rgba);
overlayMask = scLotSaturate(dot(masks,vec4(1.0,1.0,1.0,1.0)));
vec4 borderMask = min(1.0-smoothstep(max(borderCenters-lineEdge,0.05),min(borderCenters+lineEdge,0.95),pixelRGBA.rgba),masks);
float lastMax = scLotSaturate(1.0-borderMask.w);
masks = min(masks, lastMax);
lastMax = scLotSaturate(lastMax-masks.w);
borderMask.xyz = min(borderMask.xyz, lastMax);
lastMax = scLotSaturate(lastMax-borderMask.z);
masks.xyz = min(masks.xyz, lastMax);
lastMax = scLotSaturate(lastMax-masks.z);
borderMask.xy = min(borderMask.xy, lastMax);
lastMax = scLotSaturate(lastMax-borderMask.y);
masks.xy = min(masks.xy, lastMax);
lastMax = scLotSaturate(lastMax-masks.y);
borderMask.x = min(borderMask.x, lastMax);
lastMax = scLotSaturate(lastMax-borderMask.x);
masks.x = min(masks.x, lastMax);
lotColor.rgb = vec3(dot(colorsR,masks)+dot(bordersR,borderMask),dot(colorsG,masks)+dot(bordersG,borderMask),dot(colorsB,masks)+dot(bordersB,borderMask)) + scLotSaturate(1.0-overlayMask)*lotColor.rgb;
lotColor.a = scLotSaturate(lotColor.a+overlayMask);
}
void overlayGetHeight(vec4 pixelRGBA, vec2 texCoord, float blurWidth, float maskCenter, inout float height,
vec4 colorWs, vec4 borderWs, vec4 borderWidth)
{
vec2 width = fwidth(texCoord);  //abs(ddx(texCoord)) + abs(ddy(texCoord));
float lineEdge = blurWidth*max(width.x,width.y)*1.5;
vec4 maskCenters = vec4(maskCenter) - borderWidth;
vec4 borderCenters = maskCenter + borderWidth;
vec4 masks = smoothstep(max(maskCenters-lineEdge,0.05),min(maskCenters+lineEdge,0.95),pixelRGBA.rgba);
//vec4 masks = vec4(pixelRGBA.rgba>maskCenters?1.0:0.0);
vec4 borderMask = 1.0-smoothstep(max(borderCenters-lineEdge,0.05),min(borderCenters+lineEdge,0.95),pixelRGBA.rgba);
vec4 heights = mix(colorWs,borderWs,borderMask);
height = mix(height,heights.x,masks.x);
height = mix(height,heights.y,masks.y);
height = mix(height,heights.z,masks.z);
height = mix(height,heights.w,masks.w);
}
float baseGetAlpha(vec4 pixelRGBA, vec2 texCoord, float blurWidth, float maskCenter)
{
return pixelRGBA.a;
}
