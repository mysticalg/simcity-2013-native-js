// Browser construction geometry over the recovered rectangular lot dimensions.
// Saved w/h remain world AABBs for compatibility; they are not picking shapes.
export function lotFrame(lot,size){
 const angle=size?(lot.angle||0):0,c=Math.cos(angle),s=Math.sin(angle);
 return {x:lot.x,y:lot.y,u:{x:c,y:s},v:{x:-s,y:c},half:[(size?.[0]??lot.w)/2,(size?.[1]??lot.h)/2]};
}
export function containsLot(point,lot,size){
 if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return false;
 const f=lotFrame(lot,size),x=point.x-f.x,y=point.y-f.y;
 return Math.abs(x*f.u.x+y*f.u.y)<=f.half[0]+1e-8&&Math.abs(x*f.v.x+y*f.v.y)<=f.half[1]+1e-8;
}
export function lotsOverlap(a,aSize,b,bSize,inset=.5){
 const first=lotFrame(a,aSize),second=lotFrame(b,bSize),dx=b.x-a.x,dy=b.y-a.y;
 const radius=(f,axis)=>Math.max(0,f.half[0]-inset)*Math.abs(f.u.x*axis.x+f.u.y*axis.y)+Math.max(0,f.half[1]-inset)*Math.abs(f.v.x*axis.x+f.v.y*axis.y);
 return [first.u,first.v,second.u,second.v].every(axis=>Math.abs(dx*axis.x+dy*axis.y)<radius(first,axis)+radius(second,axis)-1e-8);
}
