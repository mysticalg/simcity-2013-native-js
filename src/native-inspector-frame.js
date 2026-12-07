// Original SCRUI rollover layouts and controls, bound to the browser's current
// inspection fields. This does not emulate the original simulation queries.
const version=new URL(location.href).searchParams.get('v');
const asset=file=>{const url=new URL('../assets/'+file,import.meta.url);if(version)url.searchParams.set('v',version);return url.href;};
const post=message=>parent.postMessage({channel:'simcity-native-inspector',...message},location.origin);
let source,layout,state,signature='',rows={},toggle,actions=new Map();
const find=(id,root=layout)=>root?.FindControlByID(id);
const findButton=(id,root=layout)=>{let result;all(root,control=>{if(control instanceof scrui.cButton&&control.mControlID===id)result=control;});return result;};
const put=(control,value)=>{if(control?.SetRawText){control.mDisallowHTMLEntities=true;control.SetRawText(String(value??''));}};
const all=(root,fn)=>{fn(root);root.WalkChildren(fn);};
function bind(button,name,action,enabled=true){
 if(!(button instanceof scrui.cButton))throw Error('Original inspector control missing: '+name);
 button.SetIgnoreMouse(false);button.SetEnabled(enabled);const element=button.mRootElement;element.dataset.nativeInspectorAction=name;element.setAttribute('role','button');element.setAttribute('aria-label',name);element.setAttribute('aria-disabled',String(!enabled));element.tabIndex=enabled?0:-1;
 actions.set(button,()=>{if(element.getAttribute('aria-disabled')!=='true')action();});
 if(!element.dataset.nativeInspectorKeyboard){element.dataset.nativeInspectorKeyboard='true';element.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();event.stopPropagation();actions.get(button)?.();}});}
}
function normalize(value){
 if(typeof value==='string')return source.images[value]?asset(source.images[value]):value;
 if(Array.isArray(value))return value.map(normalize);
 if(value&&typeof value==='object')for(const[key,child]of Object.entries(value))value[key]=normalize(child);
 return value;
}
function clean(root){all(root,control=>{control.SetIgnoreMouse(true);if(control instanceof scrui.cText)put(control,'');if(control instanceof scrui.cButton)control.SetEnabled(false);});}
function row(path,parent,name){const control=gUIManager.LoadAndCacheLayout(path,parent);clean(control);rows[name]=control;return control;}
const sendAction=action=>post({type:action,selection:state.selection});
function build(){
 actions.clear();rows={};toggle=null;layout?.DestroyControl();
 if(state.kind==='building'){
  const definition=source.assets[state.asset];if(!definition)throw Error('Original building inspector definition unavailable');
  layout=gUIManager.LoadLayout(definition.layout);clean(layout);layout.SetPosition(24,40,layout.mWidth,37);
  for(const id of [215184001,266494450,275684040,272036855,251480975,226403367,268222881,215183969,215183970])find(id)?.SetVisibility(false);
  const icon=find(168099868);icon.SetVisibility(!!definition.icon);if(definition.icon)icon.SetWindowImage(asset(definition.icon));
  const container=find(212238278);container.DestroyChildren();container.SetPosition(container.mLeft,37);
  let top=0;
  const details=row('Layouts/Rollovers/RolloverItemSmallTextCenter2Row.js',container,'details');details.SetPosition(0,top);top+=details.mHeight;
  if(state.density){const density=row('Layouts/Rollovers/RolloverItemSmallTextCenter2Row.js',container,'density');density.SetPosition(0,top);top+=density.mHeight;}
  if(Number.isFinite(state.maintenance)){const maintenance=row('Layouts/Rollovers/RolloverItemTextRightSmall.js',container,'maintenance');maintenance.SetPosition(0,top);top+=maintenance.mHeight;}
  layout.SetHeight(37+top);const white=find(252147891);white.SetHeight(top);
  const menu=find(215191523);menu.SetVisibility(!!state.canToggle);
  if(state.canToggle){
   const item=gUIManager.LoadAndCacheLayout('Layouts/PopupMenu/PopupMenuItemToggle-onOff.js',menu);clean(item);
   // Match cPopupMenu.UpdateItemPositions and ShowBuildingPopupMenu: the
   // footer extends the root while the main panel keeps its content height.
   item.SetPosition((menu.mWidth-item.mWidth)/2,menu.mHeight-item.mHeight);toggle=find(181820548,item);
   const panel=find(215183945);layout.SetHeight(layout.mHeight+menu.mHeight);panel.SetHeight(panel.mHeight-menu.mHeight);
  }
  // The root's original reference overrides the nested CloseButton control ID.
  find(248008263)?.SetVisibility(true);bind(findButton(248008263),'Close inspection',()=>sendAction('close'));
 }else if(state.kind==='road'){
  layout=gUIManager.LoadLayout('Layouts/Rollovers/RoadSelect.js');clean(layout);layout.SetPosition(24,40,layout.mWidth,layout.mHeight);
  for(const id of [247762610,215183969,215183970])find(id)?.SetVisibility(false);
  const details=row('Layouts/Rollovers/RolloverItemSmallTextCenter2Row.js',layout,'details'),downgrade=find(247762686);details.SetPosition(0,downgrade.mTop+downgrade.mHeight+6);layout.SetHeight(Math.max(layout.mHeight,details.mTop+details.mHeight+8));
  // A close entry is a browser navigation adaptation, using the unchanged
  // installed CloseButton rather than an invented icon or action.
  const close=gUIManager.LoadAndCacheLayout('Layouts/GlobalUI/CloseButton.js',layout);close.SetPosition(layout.mWidth-28,-2);bind(find(240419369,close),'Close inspection',()=>sendAction('close'));
 }else throw Error('Unsupported original inspector kind');
 layout.SetVisibility(true);
}
function render(){
 if(!state)return;
 const next=JSON.stringify([state.kind,state.asset,!!state.density,!!state.canToggle,Number.isFinite(state.maintenance)]);if(next!==signature){signature=next;build();}
 if(state.kind==='building'){
  put(find(164191353),state.title);
  if(toggle){toggle.SetSelected(!!state.open);bind(toggle,state.open?'Shut down building':'Reopen building',()=>sendAction('toggle'),!!state.editable);toggle.mRootElement.title=state.open?'Shut down · O / controller X':'Reopen · O / controller X';}
  if(rows.density){const density=state.density;put(find(164377449,rows.density),'Density '+density.density+' / '+density.limit+' · Development '+Math.floor(density.progress)+'%');put(find(241819987,rows.density),density.reason);}
  if(rows.maintenance){const text=find(164377449,rows.maintenance);text.SetLocaleText(new scrui.cLocaleString('BuildingRollover.json','0x0e59b2cf'));text.UpdateLocaleText({maintenance_cost:state.maintenance});find(240759694,rows.maintenance)?.SetVisibility(false);}
 }else{
  put(find(247764469),state.title);
  for(const[action,id,label]of [['upgrade',247762688,'Upgrade road'],['downgrade',247762686,'Downgrade road']]){const button=find(id),value=state.actions?.[action];put(find(247762631,button),value?.label??label);bind(button,label,()=>post({type:'road-action',action,selection:state.selection}),!!state.editable&&!!value?.enabled);}
 }
 const description=find(164377449,rows.details),hint=find(241819987,rows.details);put(description,state.description);put(hint,state.hint);description.mRootElement.title=state.description??'';hint.mRootElement.title=state.hint??'';
 post({type:'size',width:350,height:Math.ceil(layout.mHeight+100)});
}
try{
 const [response,sharedResponse]=await Promise.all([fetch(asset('ui/native-inspector/catalog.json')),fetch(asset('ui/native-runtime/catalog.json'))]);if(!response.ok||!sharedResponse.ok)throw Error('Original inspection resources unavailable');source=await response.json();const shared=await sharedResponse.json();
 const font=document.createElement('style');font.textContent=`@font-face{font-family:EAAGSimCityStdBk;src:url("${asset('ui/fonts/ea-simcity-400-f45ad498e99c.ttf')}");font-weight:400}@font-face{font-family:EAAGSimCityStdBk;src:url("${asset('ui/fonts/ea-simcity-700-b4b223ddd487.ttf')}");font-weight:700}`;document.head.append(font);
 await Promise.all(shared.styles.map(file=>new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href=asset('ui/native-runtime/'+file);link.onload=resolve;link.onerror=()=>reject(Error('Original inspector skin unavailable'));document.head.append(link);})));
 await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=asset('ui/native-runtime/'+shared.engine);script.onload=resolve;script.onerror=()=>reject(Error('Original inspector engine unavailable'));document.head.append(script);});
 for(const[path,value]of Object.entries(source.layouts))source.layouts[path]=normalize(value);
 scrui.SendXHR=(path,options)=>{const value=source.layouts[path]??source.locale[path.replace(/^Locale\/en-us\//,'')];if(value===undefined){options.error?.({},'Original inspector resource missing',path);return null;}const result=options.dataType==='json'?value:JSON.stringify(value);options.success?.(result);return result;};scrui.PostGameCommand=()=>{};scrui.Initialize();
 const handler=new scrui.cUIHandler;handler.HandleUIMessage=(message,id,control)=>{if(message===scrui.kMsgTypeButtonClicked)actions.get(control)?.();};gUIManager.RegisterUIHandler(handler);
 window.addEventListener('message',event=>{if(event.source!==parent||event.origin!==location.origin||event.data?.channel!=='simcity-native-inspector'||event.data.type!=='state')return;try{state=event.data.state;render();}catch(error){post({type:'error',message:error.message});console.error(error);}});
 for(const type of ['keydown','keyup'])window.addEventListener(type,event=>{if(event.defaultPrevented)return;if(type==='keydown'&&event.key==='Escape'){event.preventDefault();sendAction('close');}else post({type:'key',event:type,key:event.key,code:event.code,shiftKey:event.shiftKey,ctrlKey:event.ctrlKey,altKey:event.altKey,metaKey:event.metaKey,repeat:event.repeat});});
 post({type:'ready'});
}catch(error){post({type:'error',message:error.message});console.error(error);}
