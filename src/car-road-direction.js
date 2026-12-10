import {nativeCarSpawnDirection} from './car-spawn-direction.js';
import {nativeVehicleRouteRandomInteger} from './vehicle-route-random.js';
const f=Math.fround,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
const propertyKey=0x0db74e1e;
function booleanProperty(properties){
 if(properties===null)return null;
 if(typeof properties?.get!=='function')throw Error('Original typed direction properties required');
 const property=properties.get(propertyKey);if(property===null)return null;
 if(!Number.isInteger(property?.type))throw Error('Original direction property type required');
 if(property.type!==1)return null;
 if(!Number.isInteger(property.flags)||property.flags<0||property.flags>65535)throw Error('Original direction property storage flags required');
 const value=property.flags&0x30?property.value?.[0]:property.value;
 if(typeof value==='boolean')return value;
 if(!Number.isInteger(value)||value<0||value>255)throw Error('Original direction Boolean byte required');
 return value!==0;
}

// Complete 007278d0. Typed source/path overrides and route-context direction
// precede the two directed-cost comparisons. The early spawn-side return
// already applies handedness; it must not be inverted a second time.
export function nativeCarOrdinaryRoadDirection(state,common,id,path,parameter,context,providers){
 if(typeof state?.leftHandTraffic!=='boolean'||!word(state.routeRandom?.word)||!Number.isInteger(id)||id<0||id>0x7fffffff||!Number.isInteger(path)||path<0||path>0x7fffffff||!finite(parameter)||!providers||['sourceProperties','pathProperties','curve','contextDirection'].some(key=>typeof providers[key]!=='function')||(typeof providers.directedCosts!=='function'&&['transactionKey','directedCost'].some(key=>typeof providers[key]!=='function')))throw Error('Original ordinary car direction state and consumers required');
 parameter=f(parameter);
 if(booleanProperty(providers.sourceProperties(id))!==true&&booleanProperty(providers.pathProperties(path))===false)return nativeCarSpawnDirection(providers.curve(path),parameter,common?.position,state.leftHandTraffic);
 let direction=providers.contextDirection(context,path,parameter,0);
 if(!word(direction))throw Error('Original context direction word required');
 if(direction===2){
  let costs;
  if(typeof providers.directedCosts==='function')costs=providers.directedCosts(context,id,path,parameter);
  else{const key=providers.transactionKey(id);if(!word(key))throw Error('Original car transaction key required');costs=[providers.directedCost(context,key,path,0,parameter,1,0),providers.directedCost(context,key,path,1,parameter,0,0)];}
  if(!Array.isArray(costs)||costs.length!==2||!costs.every(finite))throw Error('Original directed destination query pair required');
  const first=f(costs[0]),second=f(costs[1]);
  if(!Number.isFinite(first)||!Number.isFinite(second))throw Error('Original finite directional costs required');
  const firstDistance=Math.abs(f(first-parameter)),secondDistance=Math.abs(f(parameter-second));
  direction=(first===-1&&second===-1)||firstDistance===secondDistance?nativeVehicleRouteRandomInteger(state.routeRandom,1):secondDistance>firstDistance?0:1;
 }
 return state.leftHandTraffic?(direction===0?1:0):direction;
}
