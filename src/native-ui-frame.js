// Original SCRUI owns control construction, skin states, pinning, hover and
// animation. This file supplies browser resources and the supported city data
// and command boundary; it does not run the original executable's APIs.
const query=new URL(location.href).searchParams,kind=query.get('panel'),version=query.get('v');
const url=path=>{const result=new URL(path,import.meta.url);if(version)result.searchParams.set('v',version);return result.href;};
const post=message=>parent.postMessage({channel:'simcity-native-ui',...message},location.origin);
let source,layout,state,speed,panelKind,controls=[],bindings=new Map();
const controlIndexes=new WeakMap();
const number=value=>Math.round(value??0).toLocaleString('en-US');
// Use the original formatter, including its locale-specific currency spacing.
const money=value=>new goog.i18n.NumberFormat(goog.i18n.NumberFormat.Format.SIMOLEON).format(value??0);
const cid=(id,root=layout)=>root?.FindControlByID(id)??null;
function matches(id,root=layout){
 if(!root)return [];
 let index=controlIndexes.get(root);
 if(!index){index=new Map();const add=control=>{if(!index.has(control.mControlID))index.set(control.mControlID,[]);index.get(control.mControlID).push(control);};add(root);root.WalkChildren(control=>{add(control);});controlIndexes.set(root,index);}
 return index.get(id)??[];
}
function text(id,value,root=layout){
 for(const control of matches(id,root))if(typeof control.SetRawText==='function'){
  // Native SetRawText supports markup. Dynamic city names/data remain text.
  control.mDisallowHTMLEntities=true;control.SetRawText(String(value));
 }
}
function visible(id,value,root=layout){for(const control of matches(id,root))control.SetVisibility(value);}
function buttons(id,root=layout){
 const found=matches(id,root).filter(control=>control instanceof scrui.cButton);
 // SpeedPanel has a second, authored-disabled red pause presentation with
 // the same ID. The native controller binds the first enabled pause button.
 return id===158154341?found.slice(0,1):found;
}
function enabled(id,value,root=layout){
 for(const control of buttons(id,root)){
  control.SetEnabled(value);control.mRootElement.setAttribute('aria-disabled',String(!value));control.mRootElement.tabIndex=value?0:-1;
 }
}
function label(control,name){
 const element=control.mRootElement;element.dataset.nativeControl=String(control.mControlID);element.setAttribute('role','button');element.setAttribute('aria-label',name);element.tabIndex=0;
}
function bind(id,name,action,root=layout){
 const found=buttons(id,root);if(!found.length)throw Error('Missing original interface control '+id);
 for(const control of found){label(control,name);bindings.set(control,action);}
}
function normalize(value,base){
 if(typeof value==='string')return source.images[value]?new URL(source.images[value],base).href:value;
 if(Array.isArray(value))return value.map(child=>normalize(child,base));
 if(value&&typeof value==='object')for(const [key,child]of Object.entries(value))value[key]=normalize(child,base);
 return value;
}
function removeAuthoredSamples(){
 const liveLocaleControls=new Set([223732732,223667544,244808270]);
 for(const control of controls){
  if(control instanceof scrui.cText){
   const value=String(control.GetText()??'');
   if(!liveLocaleControls.has(control.mControlID)&&(value.includes('~')||/^Month\d+$/.test(value)||(/\d/.test(value)&&/^[\s\d,.%§€$+−-]+$/.test(value))||/test test/.test(value))){
    control.mDisallowHTMLEntities=true;control.SetRawText('—');
   }
  }
  if(control instanceof scrui.cButton)control.SetEnabled(false);
 }
}
function setupHUD(){
 bind(246360712,'City budget',()=>post({type:'open',panel:'budget'}));
 bind(246360711,'Population details',()=>post({type:'open',panel:'population'}));
 bind(158154341,'Pause simulation',()=>post({type:'speed',action:'pause'}));
 for(const id of [158154345,158154349,158154352])bind(id,'Change simulation speed',()=>post({type:'speed',action:'cycle'}));
 for(const id of [246360712,246360711])enabled(id,true);
 // This is the original rename control. The shared-city protocol currently
 // has no rename operation; do not misroute it to an unrelated panel.
 enabled(240317911,false);
 visible(162918750,true);
 cid(162918750).WalkChildren(control=>{if(control instanceof scrui.cButton)control.SetEnabled(true);});
}
const budgetRows=[
 [242226048,'r'],[242226049,'c'],[242226050,'i'],[242226051,'Power'],[242226052,'Water'],[242226053,'Sewage'],
 [242226054,'Waste Disposal'],[242226055,'Government'],[242226056,'Fire'],[242226057,'Health'],[242226064,'Police'],
 [242226065,'Education'],[242226066,'Mass Transit'],[242226067,'Parks'],[242226068,'City Specialization'],
];
function setupBudget(){
 bind(240419368,'Close city budget',()=>post({type:'close'}));enabled(240419368,true);
 visible(241966048,true);visible(241966049,false);visible(241966050,false);
 for(const id of [245328693,245328688,241966524])visible(id,false);
 bind(212691588,'Decrease global tax rate',()=>changeTax(-1),cid(241966048));
 bind(212690936,'Increase global tax rate',()=>changeTax(1),cid(241966048));
 // The existing simulation has no bonds or EP1 revenue. Do not present the
 // native authored sample lender/rate fields as a working finance system.
 text(246549635,'Bonds are not available yet.');
 for(const id of [242226070,242226071])visible(id,false);
 const bonds=cid(242226069);if(bonds){text(241804088,'—',bonds);text(241804087,'—',bonds);for(const id of [241865286,241865285,241965411,241965410])visible(id,false,bonds);}
}
function changeTax(delta){
 if(!state?.editable)return;
 const next=Math.max(1,Math.min(20,state.tax+delta));if(next===state.tax)return;
 enabled(212691588,false,cid(241966048));enabled(212690936,false,cid(241966048));post({type:'tax',value:next});
}
function setupPopulation(){
 bind(240419370,'Close population details',()=>post({type:'close'}));enabled(240419370,true);
 for(const [id,name]of [[243706039,'Population details'],[243706042,'Population history']]){
  bind(id,name,()=>{cid(id).SetSelected(true);updatePopulation();});enabled(id,true);
 }
 // Native animations switch the pages when these original buttons select.
 cid(243706039).SetSelected(true);
 for(let i=0;i<12;i++)visible(250889008+i,false);
 // The native detail reports include journey counters not yet supplied by
 // this city. Unknown cells remain em dashes, rather than sample passengers.
}
function updateHUD(){
 if(!state||!speed)return;
 text(216742461,state.name);text(249592169,money(Math.floor(state.cash)));text(159532345,(state.income-state.expenses<0?'−':'+')+number(Math.abs(state.income-state.expenses))+' / hr');text(158773667,number(state.population));
 const minute=((state.minute%1440)+1440)%1440;
 text(162918750,String(Math.floor(minute/60)).padStart(2,'0')+':'+String(Math.floor(minute%60)).padStart(2,'0'));
 text(200163084,'Day '+(Math.floor(state.minute/1440)+1));
 const cash=cid(249592169),net=cid(159532345);
 cash.SetTextColor(state.cash>=1000?(panelKind==='budget'?'#ffffff':'#265e94'):state.cash>0?'#cd8b00':'#E90707');
 net.SetTextColor(state.income-state.expenses<0?'#E90707':panelKind==='budget'?'#ffffff':'#4fa047');
 cid(246360712).SetSelected(panelKind==='budget');cid(246360711).SetSelected(panelKind==='population');
 visible(240659523,false);visible(240659524,false);
 const pause=cid(158154341);pause.SetSelected(speed.paused);pause.mRootElement.setAttribute('aria-pressed',String(speed.paused));pause.mRootElement.setAttribute('aria-label',speed.paused?'Resume simulation':'Pause simulation');enabled(158154341,speed.editable);
 for(const [index,id]of [158154345,158154349,158154352].entries()){
  const control=cid(id),value=[1,3,10][index];control.SetVisibility(value===speed.displaySpeed);control.SetSelected(true);enabled(id,speed.editable);control.mRootElement.setAttribute('aria-label',['Turtle','Rabbit','Cheetah'][index]+' speed — click to change speed');control.mRootElement.dataset.speedMode=String(value);
 }
}
function updateBudget(){
 if(!state)return;
 text(245413631,'Current tax income and service maintenance. The tax control applies to all zones.');
 text(158166955,money(Math.floor(state.cash)));
 cid(223732732).UpdateLocaleText({income:money(state.income)});cid(223667544).UpdateLocaleText({expense:money(state.expenses)});
 const net=state.income-state.expenses;
 for(const id of [223740945,223740944])text(id,money(net));
 visible(241958192,net<0);visible(241958193,net>=0);
 text(250277491,'—');
 text(250278022,'—');
 // Native UpdateUI normalizes both columns to the largest individual value,
 // with 175px fills and right-aligned expenses (184px origin).
 const maximum=Math.max(0,...budgetRows.flatMap(([,group])=>{const amount=state.budgetCategories?.[group];return [amount?.income??0,amount?.expenses??0];}));
 let rowTop=cid(budgetRows[0][0]).mTop;
 for(const [id,group]of budgetRows){
  const row=cid(id);if(!row)continue;
  const amounts=state.budgetCategories?.[group]??{income:0,expenses:0};
  text(241804088,money(amounts.income),row);text(241804087,money(amounts.expenses),row);
  const income=cid(241865286,row),expense=cid(241865285,row),width=maximum>0?175*amounts.expenses/maximum:0;
  income.SetVisibility(true);income.SetWidth(maximum>0?175*amounts.income/maximum:0);
  expense.SetVisibility(true);expense.SetWidth(width);expense.SetPosition(184-width,expense.mTop,expense.mWidth,expense.mHeight);
  for(const hatch of [241965411,241965410])visible(hatch,false,row);
  row.SetPosition(row.mLeft,rowTop);rowTop+=row.mHeight+1;
 }
 const bonds=cid(242226069);bonds?.SetPosition(bonds.mLeft,rowTop);
 text(212691646,number(state.tax)+'%',cid(241966048));
 enabled(212691588,state.editable&&state.tax>1,cid(241966048));enabled(212690936,state.editable&&state.tax<20,cid(241966048));
}
function updatePopulation(){
 if(!state)return;
 text(237979511,number(state.population));text(243425051,'—');text(243427998,'—');
 // Use recovered controller bindings. PopulationUI2 also contains an older
 // hidden report with different IDs; its totals are not the visible table.
 const known={'residential.data.totalWorkers.value':state.workers,'residential.data.totalShoppers.value':state.shoppers,'residential.data.totalKids.value':state.children};
 for(const [id,path]of Object.entries(source.populationBindings))if(Object.hasOwn(known,path))text(Number(id),number(known[path]));
 const title=cid(244808270);if(title){title.mDisallowHTMLEntities=true;title.UpdateLocaleText({city:state.name});}
 text(245522673,'Current population and resident role totals. Wealth, commute and population-history data are not available yet.');
 text(205505356,'Current population and resident role totals. Wealth, commute and population-history data are not available yet.');
 for(let i=0;i<12;i++)visible(250889008+i,false);
}
function apply(){if(kind==='hud')updateHUD();else if(kind==='budget')updateBudget();else updatePopulation();}

try{
 const base=new URL('../assets/ui/native-runtime/',import.meta.url),catalogURL=new URL('catalog.json',base);if(version)catalogURL.searchParams.set('v',version);
 const response=await fetch(catalogURL);if(!response.ok)throw Error('Original UI resource catalogue unavailable');source=await response.json();
 const font=document.createElement('style');font.textContent=`@font-face{font-family:EAAGSimCityStdBk;src:url("${url('../assets/ui/fonts/ea-simcity-400-f45ad498e99c.ttf')}");font-weight:400}@font-face{font-family:EAAGSimCityStdBk;src:url("${url('../assets/ui/fonts/ea-simcity-700-b4b223ddd487.ttf')}");font-weight:700}`;document.head.append(font);
 await Promise.all(source.styles.map(file=>new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href=new URL(file,base);if(version)link.href+='?v='+encodeURIComponent(version);link.onload=resolve;link.onerror=()=>reject(Error('Original UI skin unavailable'));document.head.append(link);} )));
 await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL(source.engine,base);if(version)script.src+='?v='+encodeURIComponent(version);script.onload=resolve;script.onerror=()=>reject(Error('Original UI framework unavailable'));document.head.append(script);});
 for(const [path,data]of Object.entries(source.layouts))source.layouts[path]=normalize(data,base);
 scrui.SendXHR=(path,options)=>{
  const data=source.layouts[path]??source.locale[path.replace(/^Locale\/en-us\//,'')];
  if(data===undefined){options.error?.({},'Original browser UI resource missing',path);console.warn('Missing original UI resource',path);return null;}
  const result=options.dataType==='json'?data:JSON.stringify(data);options.success?.(result);return result;
 };
 scrui.PostGameCommand=command=>{if(String(command).startsWith('sendsoundevent'))post({type:'sound',name:String(command)});};
 scrui.Initialize();
 layout=gUIManager.LoadLayout(kind==='hud'?'Layouts/Browser/CityHUD.js':kind==='budget'?'Layouts/GlobalUI/BudgetUI2.js':'Layouts/GlobalUI/PopulationUI2.js');
 if(!layout)throw Error('Original UI layout could not construct');
 if(kind==='hud')gUIManager.LoadAndCacheLayout('Layouts/GlobalUI/SpeedPanel.js',cid(182358354));
 // PopulationUI2 intentionally has children beyond its 494px outer box.
 // Retain that authored box (resizing it moves pinned tabs/skin) while the
 // surrounding browser frame includes the full 644px content extent.
 if(kind!=='hud')layout.SetPosition(10,10,kind==='budget'?920:899,kind==='budget'?648:494);
 layout.SetVisibility(true);layout.WalkChildren(control=>{controls.push(control);});
 removeAuthoredSamples();
 if(kind==='hud')setupHUD();else if(kind==='budget')setupBudget();else setupPopulation();
 const handler=new scrui.cUIHandler;
 handler.HandleUIMessage=(message,id,control)=>{if(message===scrui.kMsgTypeButtonClicked)bindings.get(control)?.();};
 gUIManager.RegisterUIHandler(handler);
 for(const [control,action]of bindings){
  control.mRootElement.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&control.mRootElement.getAttribute('aria-disabled')!=='true'){event.preventDefault();event.stopPropagation();action();}});
 }
 window.addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==location.origin||event.data?.channel!=='simcity-native-ui'||event.data.type!=='state')return;
  state=event.data.state;speed=event.data.speed;panelKind=event.data.panel;apply();
 });
 window.addEventListener('keydown',event=>{
  if(event.defaultPrevented)return;
  if(event.key==='Escape'&&kind!=='hud'){event.preventDefault();post({type:'close'});return;}
  if(kind==='hud'){event.preventDefault();post({type:'key',event:'keydown',key:event.key,code:event.code,shiftKey:event.shiftKey,ctrlKey:event.ctrlKey,altKey:event.altKey,metaKey:event.metaKey,repeat:event.repeat});}
 });
 window.addEventListener('keyup',event=>{if(kind==='hud')post({type:'key',event:'keyup',key:event.key,code:event.code,shiftKey:event.shiftKey});});
 post({type:'ready'});
}catch(error){
 document.body.textContent='The original interface could not load. Your city is retained.';post({type:'error',message:error.message});console.error(error);
 window.addEventListener('keydown',event=>{if(event.key==='Escape')post({type:'close'});});
}
