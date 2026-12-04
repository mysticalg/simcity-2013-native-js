// Recovered vehicle shader operations, separate from palette-building materials.
const f=Math.fround;
const channels=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
export function originalVehicleDiffuse(paint,diffuse){
 if(!channels(paint,3)||!channels(diffuse,4))throw Error('Invalid original vehicle material channels');
 const alpha=f(diffuse[3]);return paint.map((v,i)=>f(f(v)+f(alpha*f(f(diffuse[i])-f(v)))));
}
export function originalVehicleNormal(sample){
 if(!channels(sample,4))throw Error('Invalid original vehicle normal channels');
 const x=f(f(f(sample[1])*2)-f(.9985)),y=f(f(f(sample[3])*2)-f(.9985));
 return [x,y,f(Math.sqrt(Math.max(0,Math.min(1,f(1-f(f(x*x)+f(y*y)))))))];
}
// Shader helpers consume the caller's actual instance paint coordinate. Lighting,
// tangent construction and original reflection/interior passes remain external.
export function vehicleShaderBindings(textures,paintCoordinate){
 if(!Number.isFinite(paintCoordinate)||paintCoordinate<0||paintCoordinate>1)throw Error('Missing original vehicle instance paint coordinate');
 for(const slot of ['0','1','5'])if(!textures?.[slot])throw Error('Missing original vehicle texture slot '+slot);
 return {diffuse:textures['0'],normal:textures['1'],paintPalette:textures['5'],paintCoordinate};
}
