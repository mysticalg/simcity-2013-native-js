// SpeedPanel + cSpeedUIHandler from the installed game. Browser speed numbers
// remain the existing save/network values; they are not native speed factors.
const speeds=[1,3,10],valid=value=>value===0||speeds.includes(value);
export function createNativeSpeedSelection(){
 const previous=new Map();let speed=1,key='local';
 function sync(value,cityKey='local'){
  if(!valid(value)||typeof cityKey!=='string')throw Error('Known city speed and identity required');
  speed=value;key=cityKey;if(speed!==0)previous.set(key,speed);
  return{paused:speed===0,displaySpeed:previous.get(key)??1};
 }
 return{sync,pauseValue:()=>speed===0?(previous.get(key)??1):0,cycleValue:()=>speeds[(speeds.indexOf(previous.get(key)??1)+1)%speeds.length]};
}

export function mountNativeSpeedPanel(container,definition,{assetUrl,onSelect}={}){
 if(!container||definition?.format!==1||definition.speeds?.length!==3||typeof assetUrl!=='function'||typeof onSelect!=='function')throw Error('Original speed panel definition and consumers required');
 const clock=container.querySelector('#clock');if(!clock)throw Error('City clock control required');
 const selection=createNativeSpeedSelection();container.classList.add('native-speed-panel');
 container.querySelectorAll('[data-speed]').forEach(button=>button.remove());
 const create=(row,role)=>{
  if(!Array.isArray(row.images)||row.images.length!==8||!row.icons?.length)throw Error('Original speed button states required');
  const button=document.createElement('button');button.type='button';button.dataset.nativeSpeedControl=role;button.dataset.nativeControl=String(row.id);
  button.style.width=row.width+'px';button.style.height=row.height+'px';
  for(const [name,index]of [['normal',0],['hover',1],['pressed',2],['disabled',3],['selected',4],['selectedHover',5],['selectedPressed',6],['selectedDisabled',7]])button.style.setProperty('--native-speed-'+name,`url("${assetUrl('./assets/'+row.images[index])}")`);
  const icon=document.createElement('img');icon.alt='';icon.draggable=false;button.append(icon);
  container.append(button);return{button,icon};
 };
 const pause=create(definition.pause,'pause'),cycle=create(definition.speeds[0],'cycle');
 container.style.setProperty('--native-speed-width',(definition.speeds[0].left-definition.pause.left+definition.speeds[0].width)+'px');
 cycle.button.style.left=(definition.speeds[0].left-definition.pause.left)+'px';
 pause.button.onclick=()=>onSelect(selection.pauseValue());cycle.button.onclick=()=>onSelect(selection.cycleValue());
 const setIcon=(target,row,selected)=>{
  const icon=row.icons[selected&&row.icons.length>1?1:0];
  target.icon.src=assetUrl('./assets/'+icon.file);for(const field of ['left','top','width','height'])target.icon.style[field]=icon[field]+'px';
 };
 return{
  sync(speed,{editable=true,cityKey='local'}={}){
   const state=selection.sync(speed,cityKey),index=speeds.indexOf(state.displaySpeed),row=definition.speeds[index];
   pause.button.disabled=cycle.button.disabled=!editable;
   pause.button.setAttribute('aria-pressed',String(state.paused));
   pause.button.title=pause.button.ariaLabel=state.paused?'Resume simulation':'Pause simulation';
   cycle.button.title=cycle.button.ariaLabel=['Turtle','Rabbit','Cheetah'][index]+' speed — click to change speed';
   cycle.button.dataset.nativeControl=String(row.id);cycle.button.dataset.speedMode=String(state.displaySpeed);cycle.button.dataset.nativeSelected='true';
   setIcon(pause,definition.pause,state.paused);setIcon(cycle,row,false);
  },
  pauseValue(speed,cityKey='local'){selection.sync(speed,cityKey);return selection.pauseValue();}
 };
}
