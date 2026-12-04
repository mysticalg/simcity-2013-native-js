// Installed 0051ed60/0051d210. The containment helper assumes collinearity;
// it only checks the segment's nonconstant axis, not point-to-line distance.
const f=Math.fround,add=(a,b)=>f(a+b),sub=(a,b)=>f(a-b),mul=(a,b)=>f(a*b);
const finite=n=>Number.isFinite(n)&&Number.isFinite(f(n)),EPS=f(1/65536);
function points(values,count){
  if(!Array.isArray(values)||values.length!==count||values.some(p=>!Array.isArray(p)||p.length!==2||!p.every(finite)))throw Error('Invalid native planar intersection points');
  return values.map(p=>p.map(f));
}
function contains(point,a,b){const axis=a[0]===b[0]?1:0;return point[axis]>=Math.min(a[axis],b[axis])&&point[axis]<=Math.max(a[axis],b[axis]);}
export function nativeCollinearSegmentContains(values){const [point,a,b]=points(values,3);return contains(point,a,b);}
export function nativeZoningSegmentIntersection(values){
  const [a,b,c,d]=points(values,4),rx=sub(b[0],a[0]),ry=sub(b[1],a[1]),sx=sub(d[0],c[0]),sy=sub(d[1],c[1]),wx=sub(a[0],c[0]),wy=sub(a[1],c[1]);
  const determinant=sub(mul(sy,rx),mul(sx,ry));
  const firstNumerator=sub(mul(wy,sx),mul(wx,sy)),secondNumerator=sub(mul(wy,rx),mul(wx,ry));
  const none=()=>({kind:0,first:null,second:null}),one=point=>({kind:1,first:point,second:null});
  if(Math.abs(determinant)>=EPS){
    const reciprocal=f(1/determinant),u=mul(firstNumerator,reciprocal),v=mul(secondNumerator,reciprocal);
    return u>=0&&u<=1&&v>=0&&v<=1?one([add(a[0],mul(rx,u)),add(mul(ry,u),a[1])]):none();
  }
  if(secondNumerator!==0||firstNumerator!==0)return none();
  const rr=add(mul(rx,rx),mul(ry,ry)),ss=add(mul(sy,sy),mul(sx,sx));
  if(rr===0)return ss===0?(a[0]===c[0]&&a[1]===c[1]?one(a):none()):(contains(a,c,d)?one(a):none());
  if(ss===0)return contains(c,a,b)?one(c):none();
  let start,end;
  if(sx===0){const inverse=f(1/sy);start=mul(inverse,wy);end=mul(inverse,sub(b[1],c[1]));}
  else{const inverse=f(1/sx);start=mul(inverse,wx);end=mul(inverse,sub(b[0],c[0]));}
  if(end<start)[start,end]=[end,start];
  if(start>1||end<0)return none();
  if(start<0)start=0;if(end>1)end=1;
  const at=t=>[add(c[0],mul(sx,t)),add(c[1],mul(sy,t))];
  if(start===end)return one(at(start));
  return {kind:2,first:at(start),second:at(end)};
}
