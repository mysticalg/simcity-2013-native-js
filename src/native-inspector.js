// Host ownership/permission boundary for original building/road rollovers.
export function mountNativeInspector({assetUrl,onToggle,onRoadAction,onClose,onKey,onError}){
 const frame=document.createElement('iframe'),url=new URL(assetUrl('./src/native-inspector-frame.html'),location.href),legacy=document.getElementById('tool-panel');
 frame.id='native-inspector-document';frame.src=url.href;frame.title='Original building and road inspection';frame.setAttribute('scrolling','no');frame.hidden=true;document.getElementById('game').append(frame);
 let ready=false,styled=false,failed=false,current=null,size={width:350,height:300};
 const visible=()=>{const show=!!current&&ready&&styled&&!failed;frame.hidden=!show;legacy.classList.toggle('native-inspection-replaced',show);};
 function position(){const scale=Math.min(1,(innerWidth-16)/size.width,(innerHeight-145)/size.height);frame.style.width=size.width+'px';frame.style.height=size.height+'px';frame.style.transform=`scale(${Math.max(.1,scale)})`;}
 function publish(){if(ready&&current)frame.contentWindow.postMessage({channel:'simcity-native-inspector',type:'state',state:current},url.origin);visible();position();}
 function show(kind,value){if(!value||!Number.isInteger(value.id)||value.id<0)throw Error('Current inspector selection identity required');current={...value,kind,selection:kind+':'+value.id+':'+(value.asset??'')};publish();}
 const skin=document.createElement('link');skin.rel='stylesheet';skin.href=assetUrl('./src/native-inspector.css');skin.onload=()=>{styled=true;publish();};skin.onerror=()=>{failed=true;visible();onError?.('Original inspector host style unavailable');};document.head.append(skin);
 window.addEventListener('resize',position);
 window.addEventListener('message',event=>{
  if(event.source!==frame.contentWindow||event.origin!==url.origin||event.data?.channel!=='simcity-native-inspector')return;
  const message=event.data;
  if(message.type==='ready'){ready=true;publish();return;}
  if(message.type==='error'){failed=true;visible();onError?.(String(message.message));return;}
  if(message.type==='size'){if(Number.isFinite(message.width)&&message.width>=200&&message.width<=600&&Number.isFinite(message.height)&&message.height>=100&&message.height<=800){size={width:message.width,height:message.height};position();}return;}
  if(!current)return;
  if(message.type==='key'){onKey?.(message);return;}
  if(message.selection!==current.selection)return;
  if(message.type==='close'){onClose?.();return;}
  if(!current.editable)return;
  if(message.type==='toggle'&&current.kind==='building'&&current.canToggle)onToggle?.(current.id);
  if(message.type==='road-action'&&current.kind==='road'&&['upgrade','downgrade'].includes(message.action)&&current.actions?.[message.action]?.enabled)onRoadAction?.(current.id,message.action);
 });
 return{showBuilding:value=>show('building',value),showRoad:value=>show('road',value),close(){current=null;visible();}};
}
