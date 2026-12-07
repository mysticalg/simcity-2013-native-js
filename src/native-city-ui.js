import {createNativeSpeedSelection} from './native-speed-panel.js';

// Host bridge for the original SCRUI documents. City commands stay in the
// existing application path, including permissions, pending work and replay.
export function mountNativeCityUI({assetUrl,onSelect,onTax,onPanelOpen,onKey,onSound,onError}){
 const container=document.getElementById('native-city-hud'),selection=createNativeSpeedSelection();
 if(!container||[assetUrl,onSelect,onTax,onPanelOpen,onKey].some(fn=>typeof fn!=='function'))throw Error('Native city HUD and command bindings required');
 const legacy=document.createElement('div');legacy.hidden=true;legacy.className='native-ui-legacy';legacy.append(...container.childNodes);container.append(legacy);
 const extras=document.createElement('section');extras.className='native-city-extra-status';extras.setAttribute('aria-label','City status');
 extras.append(document.getElementById('utilities').parentElement,document.getElementById('happiness'),document.getElementById('creator-name'));
 document.querySelector('.header-actions').append(extras);
 const frames=new Map();let latest=null,speedState=null,panel=null,lastRunningKey='local';
 function send(frame,data){if(frame?.ready)frame.element.contentWindow.postMessage({channel:'simcity-native-ui',...data},frame.origin);}
 function create(kind){
  const frame=document.createElement('iframe'),url=new URL(assetUrl('./src/native-ui-frame.html'),location.href);
  url.searchParams.set('panel',kind);frame.src=url.href;frame.title=kind==='hud'?'Original city HUD':kind==='budget'?'City budget':'Population details';
  frame.dataset.nativeUI=kind;frame.setAttribute('scrolling','no');frame.className=kind==='hud'?'native-hud-document':'native-panel-document';
  const state={element:frame,kind,origin:url.origin,ready:false,last:null};frames.set(frame,state);
  if(kind==='hud')container.append(frame);
  else{const box=document.createElement('div');box.id='native-city-panel';box.setAttribute('role','dialog');box.setAttribute('aria-label',frame.title);box.append(frame);document.getElementById('game').append(box);state.box=box;}
  return state;
 }
 const hud=create('hud');
 function publish(){
  for(const frame of frames.values()){
   const payload=JSON.stringify({state:latest,speed:speedState,panel:panel?.kind??null});
   if(frame.ready&&payload!==frame.last){send(frame,{type:'state',state:latest,speed:speedState,panel:panel?.kind??null});frame.last=payload;}
  }
 }
 function closePanel(){if(panel){frames.delete(panel.element);panel.box.remove();panel=null;publish();document.getElementById('city').focus();}}
 function openPanel(kind){
  if(!['budget','population'].includes(kind))throw Error('Unknown native city panel');
  if(panel?.kind===kind){closePanel();return;}
  onPanelOpen();closePanel();panel=create(kind);resize();publish();
 }
 function resize(){
  const hudScale=Math.min(1,innerWidth/1024);
  hud.element.style.width=Math.max(1024,innerWidth)+'px';hud.element.style.height='55px';hud.element.style.transform=`scale(${hudScale})`;
  document.body.style.setProperty('--native-hud-height',55*hudScale+'px');
  if(!panel)return;
  const width=panel.kind==='budget'?940:919,height=668;
  const scale=Math.min(1,(innerWidth-16)/width,(innerHeight-125)/height);
  panel.box.style.width=width*scale+'px';panel.box.style.height=height*scale+'px';panel.element.style.width=width+'px';panel.element.style.height=height+'px';panel.element.style.transform=`scale(${scale})`;
 }
 window.addEventListener('resize',resize);
 resize();
 window.addEventListener('message',event=>{
  const frame=[...frames.values()].find(row=>row.element.contentWindow===event.source);
  if(!frame||event.origin!==frame.origin||event.data?.channel!=='simcity-native-ui')return;
  const message=event.data;
  if(message.type==='ready'){frame.ready=true;frame.last=null;publish();return;}
  if(message.type==='error'){onError?.(String(message.message));return;}
  if(message.type==='close'){closePanel();return;}
  if(message.type==='open'&&frame.kind==='hud'){openPanel(message.panel);return;}
  if(message.type==='key'){if(message.key==='Escape'&&panel){closePanel();document.getElementById('city').focus();}else onKey(message);return;}
  if(message.type==='sound'){onSound?.(message.name);return;}
  if(!latest?.editable)return;
  if(message.type==='speed'&&frame.kind==='hud')onSelect(message.action==='pause'?selection.pauseValue():selection.cycleValue());
  if(message.type==='tax'&&frame.kind==='budget'&&Number.isInteger(message.value)&&message.value>=1&&message.value<=20)onTax(message.value);
 });
 return{
  sync(speed,{editable=true,cityKey='local'}={}){lastRunningKey=cityKey;speedState={...selection.sync(speed,cityKey),editable};publish();},
  pauseValue(speed,cityKey=lastRunningKey){selection.sync(speed,cityKey);return selection.pauseValue();},
  update(city,{name='',editable=true,cityKey='local'}={}){
   latest={name,cash:city.cash,tax:city.tax,minute:city.minute,population:city.stats.population,workers:city.stats.workers,shoppers:city.stats.shoppers,children:city.stats.children,jobs:city.stats.jobs,jobCapacity:city.stats.jobCapacity,income:city.stats.income,expenses:city.stats.expenses,budgetCategories:city.stats.budgetCategories,editable};
   speedState={...selection.sync(city.speed,cityKey),editable};lastRunningKey=cityKey;publish();
  },openPanel,closePanel,
 };
}
