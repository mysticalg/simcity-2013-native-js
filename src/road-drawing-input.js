// 007d3fe0 rectangle (2) and circle (4) anchor-update branches only.
// Each anchor retains the seven floats and final flag byte of the
// original 32-byte record. Duplicate testing uses projected XY and flag byte.
const f=Math.fround,threshold=0.04000000283122063;
export const NATIVE_DRAWING_DUPLICATE_DISTANCE_SQUARED=threshold;
function record(row){
 const vector=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Number.isFinite(f(n)));
 if(!vector(row?.position)||!vector(row.projected)||!Number.isFinite(row.heading)||!Number.isFinite(f(row.heading))||!Number.isInteger(row.flag)||row.flag<0||row.flag>255)throw Error('Invalid original road drawing anchor');
 return {position:row.position.map(f),projected:row.projected.map(f),heading:f(row.heading),flag:row.flag};
}
export function updateNativeTwoAnchorDrawing(mode,anchors,incoming){
 if(![2,4].includes(mode)||!Array.isArray(anchors)||anchors.length>4096)throw Error('Unsupported original two-anchor drawing state');
 const current=anchors.map(record),next=record(incoming),last=current.at(-1);
 if(last){const y=f(last.projected[1]-next.projected[1]),x=f(last.projected[0]-next.projected[0]),square=f(f(y*y)+f(x*x));if(square<threshold&&(last.flag&255)===(next.flag&255))return {changed:false,anchors:current};}
 if(current.length>=2)current.pop();current.push(next);
 return {changed:true,anchors:current};
}
