// Logical storage for the parts of a newly allocated Vehicle represented by
// this port. null means unwritten native storage, never a fabricated byte or
// Float. 00725fa0 writes the path words and route words; it does not initialize
// the cache's trailing bytes, curve, curve samples or inverse scale.
export function nativeAllocateCarActorStorage(){
 return {rows:Array.from({length:12},()=>[null,null,null]),reservations:[],routeState:{words:Array(14).fill(null)},curveSamples:Array(10).fill(null)};
}
