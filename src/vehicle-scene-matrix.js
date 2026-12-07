const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const vector=(value,count)=>Array.isArray(value)&&value.length===count&&value.every(finite);

// 00c13330 uploads the actual selected mesh bucket's native56-byte frames.
// Both culled and unculled branches write all9 stored rotation components
// multiplied by frame.scale, then stored position. Flags are NOT consulted:
// missing runtime rotation values must never be replaced with an identity.
// This compact result omits the4 untouched padding words of the original
// GPU stream (four Float3 groups, each at16-byte spacing).
export function nativeVehiclePackedTransform(frame){
 if(!vector(frame?.position,3)||!vector(frame?.rotation,9)||!finite(frame?.scale))throw Error('Complete original vehicle rotation, scale and position required');
 const result=[...frame.rotation.map(n=>f(f(n)*f(frame.scale))),...frame.position.map(f)];
 if(!result.every(finite))throw Error('Original vehicle GPU transform exceeds finite Float32');
 return result;
}

// Affine Matrix4 adapter for the browser's existing Z-up, column-major world.
// Native4Float3 columns become the3D transform; explicit affine padding is
// supplied for Three.js, rather than copying undefined native GPU padding.
export function nativeVehicleSceneMatrix(frame){
 const v=nativeVehiclePackedTransform(frame);
 return [v[0],v[1],v[2],0,v[3],v[4],v[5],0,v[6],v[7],v[8],0,v[9],v[10],v[11],1];
}
