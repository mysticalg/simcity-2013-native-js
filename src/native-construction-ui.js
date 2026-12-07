export function mountNativeConstructionUI({assetUrl,onSelect,onCategory,onCancel,onKey,onError}){
 const frame=document.createElement('iframe'),url=new URL(assetUrl('./src/native-construction-frame.html'),location.href),panel=document.getElementById('tool-panel');
 frame.src=url.href;frame.title='Original construction palette';frame.id='native-construction-document';frame.setAttribute('scrolling','no');frame.hidden=true;document.getElementById('game').append(frame);
 const rotation=document.getElementById('placement-rotation'),demolish=document.getElementById('auto-demolish-options'),homes=new Map([rotation,demolish].map(element=>[element,element.parentElement])),extras=document.createElement('div');extras.id='native-construction-extras';extras.hidden=true;document.getElementById('game').append(extras);
 let ready=false,state=null,active=false,failed=false;
 function publish(){if(ready&&state)frame.contentWindow.postMessage({channel:'simcity-native-construction',type:'state',state},url.origin);}
 function show(){const visible=active&&ready&&!failed;frame.hidden=!visible;panel.classList.toggle('native-construction-replaced',visible);extras.hidden=!visible;if(visible){extras.append(rotation,demolish);rotation.hidden=demolish.hidden=!state?.editable;}else for(const[element,home]of homes)home.append(element);}
 function resize(){const scale=Math.min(1,innerWidth/1104);frame.style.width='1104px';frame.style.height='280px';frame.style.transform=`scale(${scale})`;frame.style.left=(innerWidth-1104*scale)/2+'px';document.body.style.setProperty('--native-construction-scale',scale);}
 window.addEventListener('resize',resize);resize();
 window.addEventListener('message',event=>{
  if(event.source!==frame.contentWindow||event.origin!==url.origin||event.data?.channel!=='simcity-native-construction')return;
  const message=event.data;
  if(message.type==='ready'){ready=true;publish();show();return;}
  if(message.type==='error'){failed=true;show();onError?.(String(message.message));return;}
  if(!active)return;
  if(message.type==='close'){onCancel();return;}
  if(message.type==='key'){onKey(message);return;}
  if(!state?.editable)return;
  if(message.type==='select'&&state.items.some(item=>item.enabled&&item.asset===message.asset))onSelect(message.asset);
  if(message.type==='category'&&state.categories.some(category=>category.id===message.id))onCategory(message.id);
 });
 return{update(next){state=next;publish();show();},setEditable(editable){if(state&&state.editable!==editable){state={...state,editable};publish();show();}},show(tool){active=['power','water','civic'].includes(tool);show();}};
}
