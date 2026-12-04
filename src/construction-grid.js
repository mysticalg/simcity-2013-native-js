// Browser construction guides, not a recovered native road-grid algorithm.
export const constructionFrame=near=>near?{x:near.road.a.x,y:near.road.a.y,angle:near.angle}:{x:0,y:0,angle:0};
export function snapInFrame(point,frame,step=8){
 const c=Math.cos(frame.angle),s=Math.sin(frame.angle),dx=point.x-frame.x,dy=point.y-frame.y,u=Math.round((dx*c+dy*s)/step)*step,v=Math.round((-dx*s+dy*c)/step)*step;
 return {x:frame.x+u*c-v*s,y:frame.y+u*s+v*c};
}
export function constructionGrid(frame,point,height=()=>0){
 const centre=snapInFrame(point,frame),c=Math.cos(frame.angle),s=Math.sin(frame.angle),out=[];
 const vertex=(u,v)=>{const x=centre.x+u*c-v*s,y=centre.y+u*s+v*c;out.push(x,y,height(x,y)+.65)};
 for(let line=-96;line<=96;line+=8)for(let along=-96;along<96;along+=8){vertex(line,along);vertex(line,along+8);vertex(along,line);vertex(along+8,line)}
 return new Float32Array(out);
}
