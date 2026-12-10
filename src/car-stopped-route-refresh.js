// 7339E0's pre-integration timer branch. The virtual14C consumer is the
// existing reservation-release owner; 7294B0 rebuilds the real route cache.
// A false initialization result is deliberately ignored by the source.
export function nativeCarRefreshStoppedRoute(actor,common,record,path,direction,owners){
 if(!Number.isFinite(actor?.stopCountdown)||!Number.isInteger(actor.flags)||!common||!record||!Number.isInteger(path)||![0,1].includes(direction))throw Error('Original stopped-car route state required');
 if(actor.stopCountdown>0)return false;
 const refresh=!(actor.flags&0x20400);
 if(refresh&&(!Array.isArray(actor.reservations)||typeof owners?.initRoute!=='function'||actor.reservations.length&&typeof owners?.exitSpecial!=='function'))throw Error('Original stopped-car reservation and route owners required');
 actor.stopCountdown=5;
 if(refresh){
  if(actor.reservations.length)owners.exitSpecial(actor,common);
  owners.initRoute(actor,common,record,path,direction,0);
 }
 return true;
}
