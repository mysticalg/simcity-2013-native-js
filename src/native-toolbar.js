// Original installed icon identities. Layout follows the saved native city capture;
// unsupported simulation systems are not added as working services here.
export const ORIGINAL_SERVICE_ICONS=Object.freeze({
 road:'icn_sci_Roads',zones:'icn_sci_zones',power:'icn_sci_power',water:'icn_sci_Water',
 Sewage:'icn_sci_sewage',Government:'icn_sci_governement','Waste Disposal':'icn_sci_sanitation',
 Fire:'icn_sci_fire-department',Health:'icn_sci_health',Police:'icn_sci_police',Education:'icn_sci_education',
 'Mass Transit':'icn_sci_masstransit',Parks:'icn_sci_parksculture',bulldoze:'icn_sci_bulldoze',
 r:'icn_sci_residential_white',c:'icn_sci_commerical_white',i:'icn_sci_industrial_white'
});
const SELECTED_ICONS={"icn_sci_Roads": "icn_sci_roads_white", "icn_sci_zones": "icn_sci_zones_white", "icn_sci_power": "icn_sci_power_white", "icn_sci_Water": "icn_sci_Water_white", "icn_sci_sewage": "icn_sci_Sewage_white", "icn_sci_governement": "icn_sci_governement_white", "icn_sci_health": "icn_sci_Health_white", "icn_sci_police": "icn_sci_Police_white", "icn_sci_education": "icn_sci_Education_white", "icn_sci_masstransit": "icn_sci_masstransit_white", "icn_sci_parksculture": "icn_sci_parksculture_white", "icn_sci_bulldoze": "icn_sci_bulldoze_white"};
export function mountOriginalToolbar(menu,{assetUrl,select,editable}){
 menu.classList.add('native-service-toolbar');menu.setAttribute('aria-label','City services and construction');
 const image=(name)=>{const img=document.createElement('img');img.src=assetUrl('./assets/ui/native-toolbar/'+name+'.png');img.alt='';img.draggable=false;return img;};
 const add=(label,target,category,container=menu,icon=category??target)=>{
  const button=document.createElement('button');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');
  button.dataset.tool=target;button.dataset.constructionTool=target;if(category)button.dataset.category=category;
  const name=ORIGINAL_SERVICE_ICONS[icon];if(name){const normal=image(name);normal.className='native-icon-normal';button.append(normal);if(SELECTED_ICONS[name]){const selected=image(SELECTED_ICONS[name]);selected.className='native-icon-selected';button.append(selected);}}else{const text=document.createElement('span');text.textContent='⌖';button.append(text);}
  const caption=document.createElement('span');caption.className='native-service-caption';caption.textContent=label;button.append(caption);
  button.onclick=()=>{if(target!=='inspect'&&!editable())return;select(target,category);};container.append(button);return button;
 };
 add('Inspect city','inspect');add('Roads','road');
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
