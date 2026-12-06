// Original installed icon identities. Layout follows the saved native city capture;
// unsupported simulation systems are not added as working services here.
export const ORIGINAL_SERVICE_ICONS=Object.freeze({
 road:'icn_category_roads',zones:'icn_category_zones',power:'icn_category_power',water:'icn_category_Water',
 Sewage:'icn_category_sewage',Government:'icn_category_government','Waste Disposal':'icn_category_garbage',
 Fire:'icn_category_fire',Health:'icn_category_health',Police:'icn_category_police',Education:'icn_category_education',
 'Mass Transit':'icn_sci_masstransit',Parks:'icn_category_parks',bulldoze:'icn_sci_bulldoze',
 r:'icn_category_rci_residential',c:'icn_category_rci_commercial',i:'icn_category_rci_industrial'
});
const SELECTED_ICONS={};
export function mountOriginalToolbar(menu,{assetUrl,select,editable}){
 menu.classList.add('native-service-toolbar');menu.setAttribute('aria-label','City services and construction');
 const image=name=>{const glyph=document.createElement('span');glyph.className='native-service-glyph';glyph.style.maskImage=`url("${assetUrl('./assets/ui/native-toolbar/'+name+'.png')}")`;glyph.style.webkitMaskImage=glyph.style.maskImage;glyph.setAttribute('aria-hidden','true');return glyph;};
 const add=(label,target,category,container=menu,icon=category??target)=>{
  const button=document.createElement('button');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');
  button.dataset.tool=target;button.dataset.constructionTool=target;if(category)button.dataset.category=category;
  const name=ORIGINAL_SERVICE_ICONS[icon];if(name){const normal=image(name);normal.classList.add('native-icon-normal');button.append(normal);if(SELECTED_ICONS[name]){const selected=image(SELECTED_ICONS[name]);selected.className='native-icon-selected';button.append(selected);}}else{const text=document.createElement('span');text.textContent='⌖';button.append(text);}
  const caption=document.createElement('span');caption.className='native-service-caption';caption.textContent=label;button.append(caption);
  button.onclick=()=>{if(target!=='inspect'&&!editable())return;select(button.getAttribute('aria-pressed')==='true'?'inspect':target,category);};container.append(button);return button;
 };
 add('Roads','road');
 const zoning=document.createElement('div');zoning.className='native-zoning-group';menu.append(zoning);
 const zones=document.createElement('button');zones.type='button';zones.dataset.zoneToggle='true';zones.title='Zones';zones.setAttribute('aria-label','Zones');zones.setAttribute('aria-expanded','false');zones.setAttribute('aria-controls','native-zone-palette');zones.append(image(ORIGINAL_SERVICE_ICONS.zones));zoning.append(zones);
 const palette=document.createElement('div');palette.id='native-zone-palette';palette.hidden=true;palette.setAttribute('aria-label','Zone types');zoning.append(palette);
 for(const[label,target]of [['Residential','r'],['Commercial','c'],['Industrial','i']])add(label,target,null,palette);
 zones.onclick=()=>{if(!editable())return;palette.hidden=!palette.hidden;zones.setAttribute('aria-expanded',String(!palette.hidden));};
 for(const[label,target,category]of [['Power','power'],['Water','water'],...['Sewage','Government','Waste Disposal','Fire','Health','Police','Education','Mass Transit','Parks'].map(c=>[c,'civic',c])])add(label,target,category);
 add('Bulldoze','bulldoze');
 menu.addEventListener('keydown',event=>{if(event.key==='Escape'){palette.hidden=true;zones.setAttribute('aria-expanded','false');zones.focus();}});
 menu.syncZones=tool=>{zones.classList.toggle('active',['r','c','i'].includes(tool));if(!['r','c','i'].includes(tool)){palette.hidden=true;zones.setAttribute('aria-expanded','false');}};
 return menu;
}
