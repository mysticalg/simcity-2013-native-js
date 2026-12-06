// EA SimCity 2013 manual, Key Commands pp2-4. Menus and road draw keys also
// correspond to recovered construction UI commands. This is input dispatch,
// not a claim that every native menu, camera or simulation system is complete.
// https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-SIMCITY/SimCity_2013.pdf
export function nativeShortcut(event,{roadMenu=false}={}){
 const {code,ctrlKey=false,shiftKey=false,altKey=false,metaKey=false}=event;
 if(metaKey||altKey)return null;
 if(ctrlKey){const tool={KeyR:'r',KeyC:'c',KeyI:'i'}[code];return !shiftKey&&tool?{type:'tool',tool}:null;}
 if(shiftKey){
  const tool={KeyR:'road',KeyP:'power',KeyW:'water'}[code];if(tool)return {type:'tool',tool};
  const category={KeyS:'Sewage',KeyD:'Waste Disposal',KeyG:'Government',KeyF:'Fire',KeyH:'Health',KeyC:'Police',KeyE:'Education',KeyT:'Mass Transit',KeyU:'Parks'}[code];
  return category?{type:'category',category}:null;
 }
 if(/^Digit[123]$/.test(code))return {type:'speed',speed:{Digit1:1,Digit2:3,Digit3:10}[code]};
 if(code==='Backquote')return {type:'pause'};
 if(code==='KeyB')return {type:'tool',tool:'bulldoze'};
 if(code==='F3')return {type:'budget'};
 if(roadMenu){
  const shape={KeyI:'straight',KeyO:'ellipse',KeyU:'curvy',KeyH:'rectangle',KeyJ:'arc'}[code];
  if(shape)return {type:'shape',shape};
  if(code==='KeyR')return {type:'upgrade'};
 }
 return null;
}
export function constrainedRoadShape(shape,shift){
 return shift?(shape==='rectangle'?'square':shape==='ellipse'?'circle':shape):shape;
}
