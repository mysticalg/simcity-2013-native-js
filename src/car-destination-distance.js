const f=Math.fround,MAX=f(3.4028234663852886e38),finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));
// Initial guards of 00727e50. The original does not start a destination
// search during entry/crossing or while stationary. Other states still need
// the actual traversal/reservation/curve owner; missing logic is never clear.
export function nativeCarDestinationDistance(actor){
 if(!Number.isInteger(actor?.flags)||actor.flags<0||actor.flags>0xffffffff||!finite(actor.currentSpeed))throw Error('Original destination-query actor state required');
 if(actor.flags&((1<<17)|(1<<22))||f(actor.currentSpeed)<=0)return MAX;
 throw Error('Original moving-road destination traversal required');
}
