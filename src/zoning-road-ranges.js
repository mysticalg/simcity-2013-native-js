// 006f4ed7..006f5127, the normalization/scheduling block of 006f4d30.
// Endpoint-junction lookup 00868f40 supplies the requested markers separately.
const f=Math.fround,EPS=f(1/65536);
function marker(value){
  if(!value||!Number.isInteger(value.piece)||value.piece< -0x80000000||value.piece>0x7fffffff||!Number.isFinite(value.parameter)||!Number.isFinite(f(value.parameter)))throw Error('Invalid native zoning road range marker');
  return {piece:value.piece,parameter:f(value.parameter)};
}
function before(a,b){return a.piece<b.piece||(a.piece===b.piece&&f(b.parameter-a.parameter)>EPS);}
function after(a,b){return a.piece>b.piece||(a.piece===b.piece&&f(a.parameter-b.parameter)>EPS);}
const outsideParameter=m=>m.parameter<0||m.parameter>1;
export function classifyNativeZoningRoadRange({fullStart,fullEnd,requestedStart,requestedEnd}={}){
  fullStart=marker(fullStart);fullEnd=marker(fullEnd);let start=marker(requestedStart),end=marker(requestedEnd);
  if(fullStart.piece<0||fullEnd.piece<0||fullStart.parameter<0||fullStart.parameter>1||fullEnd.parameter<0||fullEnd.parameter>1||after(fullStart,fullEnd))throw Error('Invalid native zoning road range bounds');
  const badStart=after(start,fullEnd)||before(start,fullStart),badEnd=before(end,fullStart)||after(end,fullEnd);
  const badStartParameter=outsideParameter(start),badEndParameter=outsideParameter(end),reversed=before(end,start);
  if(badStart||badStartParameter||badEnd||badEndParameter||reversed){
    if(badStart)start={...fullStart};
    else if(badStartParameter)start.parameter=Math.max(0,Math.min(1,start.parameter));
    if(badEnd)end={...fullEnd};
    else if(badEndParameter)end.parameter=Math.max(0,Math.min(1,end.parameter));
    if(before(end,start))start={...end};
  }
  const sections=[];
  if(after(start,fullStart))sections.push({start:{...fullStart},end:{...start}});
  // The source invokes the middle driver even for equal markers.
  sections.push({start:{...start},end:{...end}});
  if(before(end,fullEnd))sections.push({start:{...end},end:{...fullEnd}});
  return {start,end,sections};
}
