// Original BuildingPaletteVS, BuildingPaletteVariationVS and
// BuildingPaletteSample coordinates. Selection of the native instance variation
// is separate; do not invent a random variation from a lot ID.
export function nativeBuildingPaletteU(normalizedByte){
  if(!Number.isFinite(normalizedByte)||normalizedByte<0||normalizedByte>1)throw Error('Invalid building palette selector');
  return normalizedByte*(255/256);
}
export function nativeBuildingPaletteCoordinates(paletteU,variation,tint){
  if(!Number.isFinite(paletteU)||!Number.isInteger(variation)||variation<0||variation>6||!Array.isArray(tint)||tint.length<3||tint.slice(0,3).some(n=>!Number.isFinite(n)||n<0||n>1))throw Error('Invalid original building palette inputs');
  const u=paletteU+tint[0]/512+1/1024,v=tint[1]/16+1/32;
  return {colour:[u,variation/8+v],surface:[u,7/8+v],brightness:tint[2]*2};
}
