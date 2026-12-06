// Browser bindings around original menu images. Unsupported native systems
// remain explicit; these controls dispatch the existing editable city commands.
export function mountOriginalPalettes({assetUrl,roads,onRoadType,onRoadAction,onRoadShape,onCancel,onCityInfo}){
 const $=id=>document.getElementById(id),game=$('game'),panel=$('tool-panel');
 panel.classList.add('native-palette');panel.hidden=true;panel.dataset.view='tool';
 const close=document.createElement('button');close.id='native-palette-close';close.type='button';close.textContent='×';close.title='Close palette / cancel tool';close.setAttribute('aria-label','Close construction palette');close.onclick=onCancel;panel.append(close);panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onCancel();}});
 const body=document.createElement('div');body.id='native-city-options';
 const map=$('map-overlay'),label=panel.querySelector('label[for="map-overlay"]');body.append(label,map,$('map-legend'),$('tax-label'));panel.append(body);
 for(const id of ['building-type','building-category-controls','building-thumbnail','building-previous','building-next','road-type','road-action','road-shape']){
  const element=$(id);element.hidden=true;if(element.labels)for(const label of element.labels)label.hidden=true;
 }
 const buildingOptions=$('building-options');for(const child of buildingOptions.children)if(child.tagName==='P'||child.classList.contains('tool-choice-actions'))child.hidden=true;
 const roadOptions=$('road-options');for(const child of roadOptions.querySelectorAll('p.small'))if(child.id!=='road-density')child.hidden=true;
 const actions=document.createElement('div');actions.id='native-road-actions';for(const [mode,label]of [['build','Build'],['upgrade','Upgrade'],['downgrade','Downgrade']]){
  const button=document.createElement('button');button.type='button';button.dataset.roadAction=mode;button.textContent=label;button.onclick=()=>onRoadAction(mode);actions.append(button);
 }roadOptions.prepend(actions);
 const inventory=document.createElement('div');inventory.id='native-road-inventory';inventory.setAttribute('aria-label','Original road types');
 for(const road of roads){const button=document.createElement('button');button.type='button';button.dataset.roadEntry=String(road.entry);button.setAttribute('aria-label',road.name);button.title=road.name;
  const image=document.createElement('img');image.src=assetUrl('./assets/ui/road-menu/'+road.entry.toString(16).padStart(8,'0')+'.png');image.alt='';image.draggable=false;button.append(image);
  const text=document.createElement('span');text.textContent=road.name;button.append(text);button.onclick=()=>onRoadType(road.entry);inventory.append(button);
 }$('road-build-options').prepend(inventory);
 const shapes=document.createElement('div');shapes.id='native-road-shapes';shapes.setAttribute('aria-label','Road drawing shapes');
 for(const [mode,label,icon,supported]of [['straight','Straight','straight',true],['curvy','Curvy','curvy',true],['rectangle','Rectangle','grid',true],['square','Square','grid',true],['arc','Arc','arc',true],['circle','Circle','circle',true],['ellipse','Ellipse','circle',true]]){
  const button=document.createElement('button');button.type='button';button.dataset.roadShape=mode;button.disabled=!supported;button.title=label+(supported?'':' — reconstruction unfinished');button.setAttribute('aria-label',label+(supported?' road':' road — not available yet'));
  for(const [state,suffix]of [['normal',''],['selected','-white']]){const image=document.createElement('img');image.src=assetUrl('./assets/ui/native-toolbar/icn-roads-draw-'+icon+suffix+'.png');image.alt='';image.className='native-shape-'+state;button.append(image);}button.onclick=()=>onRoadShape(mode);shapes.append(button);
 }roadOptions.append(shapes);
 const settings=document.createElement('details');settings.id='native-city-menu';const summary=document.createElement('summary');summary.textContent='City';settings.append(summary);settings.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();settings.open=false;summary.focus();}});
 const oldActions=document.querySelector('.header-actions');settings.append(oldActions);document.querySelector('header').append(settings);
 const cityInfo=document.createElement('button');cityInfo.type='button';cityInfo.textContent='Budget and map views';cityInfo.onclick=()=>{onCityInfo();settings.open=false;};oldActions.append(cityInfo);
 const link=$('connect-online');if(link)oldActions.append(link);
 const exportCopy=document.createElement('button');exportCopy.id='native-export-pending';exportCopy.type='button';exportCopy.textContent='Export pending work';exportCopy.onclick=()=>{ $('export-recovery').click();settings.open=false;};oldActions.append(exportCopy);
 for(const button of document.querySelectorAll('.time [data-speed]')){
  const mode=Number(button.dataset.speed),stem=mode===0?'pause':mode===1?'speed1':mode===3?'speed2':'speed3';button.replaceChildren();
  for(const [state,suffix]of [['normal','normal'],['selected','selected']]){const image=document.createElement('img');image.className='native-speed-'+state;image.src=assetUrl('./assets/ui/native-toolbar/btn_hud_'+stem+'_'+suffix+'.png');image.alt='';button.append(image);}
 }
 const hud=document.createElement('div');hud.id='native-city-hud';hud.append(document.querySelector('.time'),document.querySelector('.city-name'),$('creator-name'),document.querySelector('.status'));game.append(hud);
 $('cash').parentElement.role='button';$('cash').parentElement.tabIndex=0;$('cash').parentElement.setAttribute('aria-label','City budget and tax rate');$('cash').parentElement.onclick=onCityInfo;$('cash').parentElement.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')onCityInfo();};
 document.querySelector('.toolbar')?.remove();
 const footer=document.querySelector('footer'),help=$('help-dialog');if(footer&&help){footer.classList.add('native-help-footer');help.append(footer);}
 document.body.classList.add('native-interface');
 return {syncRoads(entry,action,shape){for(const b of inventory.children)b.setAttribute('aria-pressed',String(Number(b.dataset.roadEntry)===entry));for(const b of actions.children)b.setAttribute('aria-pressed',String(b.dataset.roadAction===action));for(const b of shapes.children)b.setAttribute('aria-pressed',String(b.dataset.roadShape===shape));},showTool(tool){panel.dataset.tool=tool;panel.dataset.view='tool';panel.hidden=tool==='inspect';},showInspection(){panel.dataset.view='inspection';panel.hidden=false;},showCity(){panel.dataset.view='city';panel.hidden=false;},close(){panel.hidden=true;}};
}
