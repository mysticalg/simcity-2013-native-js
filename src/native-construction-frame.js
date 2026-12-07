// Original palette, item, subcategory and paging controls run in SCRUI.
// The browser supplies only its supported inventory and city command boundary.
const version=new URL(location.href).searchParams.get('v'),base=new URL('../assets/ui/native-runtime/',import.meta.url);
const resource=path=>{const url=new URL(path,base);if(version)url.searchParams.set('v',version);return url.href;};
const post=message=>parent.postMessage({channel:'simcity-native-construction',...message},location.origin);
let source,layout,selectionInfo,state,page=0,signature='',actions=new Map(),items=[],lastSelected;
const find=(id,root=layout)=>root?.FindControlByID(id);
function all(root,callback){callback(root);root.WalkChildren(callback);}
function text(control,value){if(!control?.SetRawText)return;control.mDisallowHTMLEntities=true;control.SetRawText(String(value));}
function bind(control,name,action,enabled=true){
 if(!(control instanceof scrui.cButton))throw Error('Missing original construction button: '+name);
 const element=control.mRootElement;element.dataset.nativeAction=name;element.setAttribute('aria-label',name);element.setAttribute('role','button');element.setAttribute('aria-disabled',String(!enabled));element.tabIndex=enabled?0:-1;
 control.SetIgnoreMouse(false);control.SetEnabled(enabled);actions.set(control,()=>{if(control.mRootElement.getAttribute('aria-disabled')!=='true')action();});
 element.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();event.stopPropagation();actions.get(control)?.();}});
}
function normalize(value){
 if(typeof value==='string')return source.images[value]?resource(source.images[value]):value;
 if(Array.isArray(value))return value.map(normalize);
 if(value&&typeof value==='object')for(const[key,child]of Object.entries(value))value[key]=normalize(child);
 return value;
}
function setPage(next){
 const container=find(161793066),viewport=container.mParentControl,perPage=Math.max(1,Math.floor(viewport.mWidth/124)),pages=Math.ceil(items.length/perPage);
 page=Math.max(0,Math.min(Math.max(0,pages-1),next));
 for(const [index,item]of items.entries()){item.SetVisibility(Math.floor(index/perPage)===page);item.SetPosition(index%perPage*item.mWidth,container.mHeight-item.mHeight);}
 for(const[id,delta]of [[185281788,-1],[185281790,1]]){
  const button=find(id);if(button){bind(button,delta<0?'Previous buildings':'Next buildings',()=>setPage(page+delta),page+delta>=0&&page+delta<pages);button.SetVisibility(pages>1);}
 }
 post({type:'page',page,pages});
}
function render(){
 if(!state)return;
 const next=JSON.stringify({...state,selected:undefined,hint:undefined,description:undefined});
 const rebuilt=next!==signature;
 if(rebuilt){
  signature=next;page=0;items=[];actions.clear();layout?.DestroyControl();
  const path=source.constructionLayouts[state.service];if(!path)throw Error('Original service palette unavailable');
  // Subcategory palettes extend 90px above their authored outer box.
  // Include that extent rather than clipping their pinned close button.
  layout=gUIManager.LoadLayout(path);layout.SetPosition(40,95,1024,150);layout.SetVisibility(true);
  all(layout,control=>{control.SetIgnoreMouse(true);if(control instanceof scrui.cButton)control.SetEnabled(false);if(control instanceof scrui.cText)text(control,'');});
  // These authored controls require unsupported adviser, unlock, grouping,
  // road-in-service and progression systems. They are not mock controls.
  for(const id of [247683512,247924457,230828025,250344888,239814192,250691983,254933775,244663392,245272264,248042660])find(id)?.SetVisibility(false);
  bind(find(240419369),'Close construction palette',()=>post({type:'close'}));
  text(find(250208043),state.service);
  const info=find(185017193);selectionInfo=null;if(info){info.SetVisibility(true);const slot=find(247767080,info)??info;slot.DestroyChildren();selectionInfo=gUIManager.LoadAndCacheLayout('Layouts/Browser/ConstructionSelectionInfo.js',slot);find(186757736,info)?.SetVisibility(false);}
  if(selectionInfo){for(const[id,name]of [[229170960,'name'],[229170956,'details']]){const control=find(id,selectionInfo);if(!control?.SetRawText)throw Error('Original construction info binding missing');control.mRootElement.dataset.nativeInfo=name;}}
  const sub=find(204052135),subRoot=find(215780043);
  if(subRoot)subRoot.SetVisibility(state.categories.length>1);
  if(sub&&state.categories.length>1){
   sub.DestroyChildren();sub.mParentControl.SetWidth(state.categories.length*145-2);sub.SetWidth(state.categories.length*145);
   for(const[index,category]of state.categories.entries()){
    const row=gUIManager.LoadAndCacheLayout('Layouts/Palette/PaletteSubCategoryButton.js',sub);row.SetPosition(index*row.mWidth,0);
    all(row,control=>control.SetIgnoreMouse(true));
    const button=find(204051110,row),selected=category.id===state.category;
    text(find(230397837,row),category.name);text(find(230397836,row),category.name);find(230397837,row)?.SetVisibility(selected);find(230397836,row)?.SetVisibility(!selected);
    button.SetSelected(selected);bind(button,category.name,()=>post({type:'category',id:category.id}),state.editable);
    for(const id of [215602425,219781060])find(id,row)?.SetVisibility(false);
   }
  }
  const container=find(161793066);if(!container)throw Error('Original building inventory container unavailable');container.DestroyChildren();
  for(const entry of state.items){
   const row=gUIManager.LoadAndCacheLayout('Layouts/Palette/BuildingItemUI.js',container),button=find(158753137,row);items.push(row);
   all(row,control=>control.SetIgnoreMouse(true));
   // Follow native lock-state helper; module grouping/progress is unavailable.
   for(const id of [270927864,263666682,273753510,219781060,241052432,232453067,253368076,253379202,246486429,247609107,250188623,250185179,250184321,250184322,250184323,250184324,250184325,250184320,266062463,215866985])find(id,row)?.SetVisibility(false);
   find(200667583,row)?.SetVisibility(!entry.enabled);
   if(entry.icon)find(158840632,row).SetWindowImage(new URL(entry.icon,location.href).href);
   bind(button,entry.name+(entry.enabled?'':' — not available yet'),()=>post({type:'select',asset:entry.asset}),state.editable&&entry.enabled);
   button.mRootElement.title=entry.name+(entry.enabled?' · §'+entry.cost.toLocaleString('en-US'):' — not available yet');button.mRootElement.dataset.asset=entry.asset??'';
  }
  setPage(0);
  layout.FindAnimationByID(250100054)?.Start(scrui.cAnimation.kPlayForward);
 }
 const selectedIndex=state.items.findIndex(item=>item.enabled&&item.asset===state.selected);
 if((rebuilt||state.selected!==lastSelected)&&selectedIndex>=0&&!items[selectedIndex].mIsVisible){const perPage=Math.max(1,Math.floor(find(161793066).mParentControl.mWidth/124));setPage(Math.floor(selectedIndex/perPage));}
 lastSelected=state.selected;
 for(const[index,row]of items.entries()){const button=find(158753137,row),selected=state.items[index].asset===state.selected&&state.items[index].enabled;button.SetSelected(selected);button.mRootElement.setAttribute('aria-pressed',String(!!selected));}
 text(find(244903423),[state.items.find(item=>item.asset===state.selected)?.name,state.hint].filter(Boolean).join(' · '));
 const selected=state.items.find(item=>item.enabled&&item.asset===state.selected);
 text(find(229170960,selectionInfo),selected?.name??state.categories.find(category=>category.id===state.category)?.name??state.service);
 text(find(229170956,selectionInfo),[state.hint,state.description].filter(Boolean).join('\n'));
}
try{
 const response=await fetch(resource('catalog.json'));if(!response.ok)throw Error('Original construction catalogue unavailable');source=await response.json();
 const font=document.createElement('style');font.textContent=`@font-face{font-family:EAAGSimCityStdBk;src:url("${new URL('../assets/ui/fonts/ea-simcity-400-f45ad498e99c.ttf',import.meta.url)}");font-weight:400}@font-face{font-family:EAAGSimCityStdBk;src:url("${new URL('../assets/ui/fonts/ea-simcity-700-b4b223ddd487.ttf',import.meta.url)}");font-weight:700}`;document.head.append(font);
 await Promise.all(source.styles.map(path=>new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href=resource(path);link.onload=resolve;link.onerror=()=>reject(Error('Original construction skin unavailable'));document.head.append(link);})));
 await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=resource(source.engine);script.onload=resolve;script.onerror=()=>reject(Error('Original interface engine unavailable'));document.head.append(script);});
 for(const[path,data]of Object.entries(source.layouts))source.layouts[path]=normalize(data);
 // Native service controllers also lay out their statistics/adviser area.
 // Until those bindings exist, retain its authored bounds while preserving
 // the original panel reveal and opacity timelines.
 for(const path of new Set(Object.values(source.constructionLayouts))){
  const root=source.layouts[path];let infoIID;
  const locate=node=>{if(node.controlID===185017193)infoIID=node.instanceID;for(const child of node.children??[])locate(child);};locate(root);
  const trim=node=>{for(const animation of node.animations??[])for(const timeline of animation.controlTimelines??[])if(timeline.animatedControlIID===infoIID)timeline.propertyTimelines=timeline.propertyTimelines.filter(property=>!['controlLeft','controlRightOffset'].includes(property.propertyID));for(const child of node.children??[])trim(child);};trim(root);
 }
 // Keep the original contextual-info text styles inside the native service
 // info slot. Its live service simulation bindings are not implemented yet;
 // selected asset/cost/loading information is the supported browser binding.
 const contextual=source.layouts['Layouts/Palette/ContextualInfo/PaletteContextualInfo.js'];
 const originalText=id=>{let result;const visit=node=>{if(node.controlID===id)result=node;for(const child of node.children??[])visit(child);};visit(contextual);if(!result)throw Error('Original construction info text unavailable');return structuredClone(result);};
 const header=originalText(229170960),body=originalText(229170956);
 Object.assign(header,{left:10,top:3,width:248,height:26,visibility:true});Object.assign(body,{left:10,top:30,width:248,height:58,visibility:true});
 source.layouts['Layouts/Browser/ConstructionSelectionInfo.js']={type:'cLayout',version:1,instanceID:1,left:30,top:0,width:264,height:90,ignoreMouse:true,visibility:true,children:[header,body]};
 scrui.SendXHR=(path,options)=>{const data=source.layouts[path]??source.locale[path.replace(/^Locale\/en-us\//,'')];if(data===undefined){options.error?.({},'Original construction resource missing',path);return null;}const result=options.dataType==='json'?data:JSON.stringify(data);options.success?.(result);return result;};
 scrui.PostGameCommand=()=>{};scrui.Initialize();
 const handler=new scrui.cUIHandler;handler.HandleUIMessage=(message,id,control)=>{if(message===scrui.kMsgTypeButtonClicked)actions.get(control)?.();};gUIManager.RegisterUIHandler(handler);
 window.addEventListener('message',event=>{if(event.source!==parent||event.origin!==location.origin||event.data?.channel!=='simcity-native-construction'||event.data.type!=='state')return;try{state=event.data.state;render();}catch(error){post({type:'error',message:error.message});console.error(error);}});
 for(const type of ['keydown','keyup'])window.addEventListener(type,event=>{if(event.defaultPrevented)return;if(event.key==='Escape'&&type==='keydown'){event.preventDefault();post({type:'close'});}else post({type:'key',event:type,key:event.key,code:event.code,shiftKey:event.shiftKey,ctrlKey:event.ctrlKey,altKey:event.altKey,metaKey:event.metaKey,repeat:event.repeat});});
 post({type:'ready'});
}catch(error){post({type:'error',message:error.message});console.error(error);}
