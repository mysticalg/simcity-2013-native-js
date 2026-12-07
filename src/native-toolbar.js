// Original installed icon identities. Layout follows the saved native city capture;
// unsupported simulation systems are not added as working services here.
export const ORIGINAL_SERVICE_ICONS=Object.freeze({
 road:'icn_category_roads',zones:'icn_category_zones',power:'icn_category_power',water:'icn_category_Water',
 Sewage:'icn_category_sewage',Government:'icn_category_government','Waste Disposal':'icn_category_garbage',
 Fire:'icn_category_fire',Health:'icn_category_health',Police:'icn_category_police',Education:'icn_category_education',
 'Mass Transit':'icn_sci_masstransit',Parks:'icn_category_parks',bulldoze:'icn_sci_bulldoze',
 r:'icn_category_rci_residential',c:'icn_category_rci_commercial',i:'icn_category_rci_industrial'
});
export function mountOriginalToolbar(menu,{assetUrl,select,editable,menus}){
 menu.classList.add('native-service-toolbar');menu.setAttribute('aria-label','City services and construction');
 const style=menus?.toolbarStyle;
 if(style){for(const [name,file]of Object.entries({normal:style.normal.images[0],hover:style.normal.images[1],pressed:style.normal.images[2],selected:style.selected.images[0],selectedHover:style.selected.images[1],disabled:style.selected.images[3]}))if(file)menu.style.setProperty('--native-category-'+name,`url("${assetUrl('./assets/'+file)}")`);menu.classList.add('native-layout-category-buttons');}
 const image=name=>{const glyph=document.createElement('span');glyph.className='native-service-glyph';glyph.style.maskImage=`url("${assetUrl('./assets/ui/native-toolbar/'+name+'.png')}")`;glyph.style.webkitMaskImage=glyph.style.maskImage;glyph.setAttribute('aria-hidden','true');return glyph;};
 const nativeIcons=(button,label,fallback)=>{
  const root=menus?.toolbar.find(row=>row.service===label);
  if(root?.icons[0]){
   button.dataset.nativeCategory=root.id;
   for(const [state,file]of [['normal',root.icons[0]],['selected',root.icons[4]??root.icons[0]]]){const icon=document.createElement('img');icon.src=assetUrl('./assets/'+file);icon.alt='';icon.draggable=false;icon.className='native-icon-'+state;button.append(icon);}
  }else if(fallback){const normal=image(fallback);normal.classList.add('native-icon-normal');button.append(normal);}
 };
 const add=(label,target,category,container=menu,icon=category??target)=>{
  const button=document.createElement('button');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');
  button.dataset.tool=target;button.dataset.constructionTool=target;if(category)button.dataset.category=category;
  if(target==='inspect'){
   // InfoButton.js uses this unchanged icn_info PNG. This explicit browser
   // inspection entry restores access removed with the old generic toolbar.
   const image=document.createElement('img');image.src=assetUrl('./assets/ui/native-runtime/resources/2f7d0004-00000000-c7d13c9c-cdf0ea9dc502.png');image.alt='';image.draggable=false;image.className='native-icon-normal';button.append(image);button.dataset.inspectionTool='true';button.title='Info / Inspect city (Esc)';
  }else nativeIcons(button,label,ORIGINAL_SERVICE_ICONS[icon]);
  const caption=document.createElement('span');caption.className='native-service-caption';caption.textContent=label;button.append(caption);
  button.onclick=()=>{if(target!=='inspect'&&!editable())return;select(button.getAttribute('aria-pressed')==='true'?'inspect':target,category);};container.append(button);return button;
 };
 add('Info / Inspect','inspect');
 add('Roads','road');
 const zoning=document.createElement('div');zoning.className='native-zoning-group';menu.append(zoning);
 const zones=document.createElement('button');zones.type='button';zones.dataset.zoneToggle='true';zones.title='Zones';zones.setAttribute('aria-label','Zones');zones.setAttribute('aria-expanded','false');zones.setAttribute('aria-controls','native-zone-palette');nativeIcons(zones,'Zones',ORIGINAL_SERVICE_ICONS.zones);zoning.append(zones);
 const palette=document.createElement('div');palette.id='native-zone-palette';palette.hidden=true;palette.setAttribute('aria-label','Zone types');zoning.append(palette);
 for(const[label,target]of [['Residential','r'],['Commercial','c'],['Industrial','i']])add(label,target,null,palette);
 zones.onclick=()=>{if(!editable())return;const opening=palette.hidden;if(opening)select('inspect');palette.hidden=!opening;zones.setAttribute('aria-expanded',String(opening));};
 for(const[label,target,category]of [['Power','power'],['Water','water'],...['Sewage','Government','Waste Disposal','Fire','Health','Police','Education','Mass Transit','Parks'].map(c=>[c,'civic',c])])add(label,target,category);
 const disasters=add('Disasters','disasters');disasters.dataset.nativeUnavailable='true';disasters.disabled=true;disasters.title='Disasters are not available yet';disasters.setAttribute('aria-label','Disasters — not available yet');
 add('Bulldoze','bulldoze');
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'){palette.hidden=true;zones.setAttribute('aria-expanded','false');zones.focus();}});
 menu.syncZones=tool=>{zones.classList.toggle('active',['r','c','i'].includes(tool));if(!['r','c','i'].includes(tool)){palette.hidden=true;zones.setAttribute('aria-expanded','false');}};
 return menu;
}
