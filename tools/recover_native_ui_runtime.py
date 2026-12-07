"""Recover the installed SCRUI framework, layouts and skin dependencies read-only."""
import argparse, hashlib, json, re
from pathlib import Path, PurePosixPath
from dbpf import Package
from properties import props

def identity(name):
    value=0x811c9dc5
    for char in name.lower():value=((value*0x1000193)&0xffffffff)^ord(char)
    return value

def recover(root,output):
    output.mkdir(parents=True,exist_ok=True)
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs=[Package(latest)]+[Package(root/'SimCityData'/n)for n in ['SimCity_Game.package','SimCity_App.package','SimCity_Graphics.package']]
    locale=Package(root/'SimCityData/Locale/en-us/Data.package');owners={};sources={};files={};missing=set();images={}
    for pack in packs:
        for key in pack.index:owners.setdefault(key,pack)
    label=lambda key:':'.join(f'{n:08x}'for n in key)
    def read(key,pack=None):
        pack=pack or owners[key];raw=pack.get(key)
        sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw))
        return raw
    def save(file,raw,key):
        path=output/file;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)
        files[file]=dict(tgi=label(key),sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw))
    def art(path):
        if path in images:return images[path]
        stem=PurePosixPath(path).stem;kind=0x2f7d0004
        key=(kind,0,identity(stem))
        if key not in owners:
            missing.add(path);images[path]=None;return None
        raw=read(key)
        if raw[:8]!=b'\x89PNG\r\n\x1a\n':raise ValueError('Unsupported original UI image '+path)
        file='resources/'+label(key).replace(':','-')+'-'+hashlib.sha256(raw).hexdigest()[:12]+'.png'
        save(file,raw,key);images[path]=file;return file
    engine_key=(0x67771f5c,0x40464200,0x7d14be70)
    save('SCRUI_min.js',read(engine_key),engine_key)
    css=[]
    # Keep original CSS in the isolated UI document; only resource URLs change.
    for name in ['GeneralStyles','WindowStyles','ButtonStyles','WindowNineSliceStyles','ButtonNineSliceStyles','AutoGenWindowNineSliceStyles','AutoGenButtonNineSliceStyles','TextStyles','TextInputStyles','SimCityGlobal','animate']:
        key=(0x2c978db6,0,identity(name))
        if key not in owners:raise ValueError('Missing native UI stylesheet '+name)
        raw=read(key);text=raw.decode('utf-8-sig')
        def url(match):
            path=match.group(1).strip().strip('\"\'')
            if path.startswith('data:')or path.startswith('#'):return match.group(0)
            file=art(path)
            return 'url("../'+(file or 'missing/'+PurePosixPath(path).name)+'")'
        text=re.sub(r'url\(([^)]+)\)',url,text)
        file='Styles/'+name+'.css';save(file,text.encode('utf-8'),key);css.append(file)
    layouts={};tables={};loading=set()
    def load_layout(path,key=None):
        if path in layouts:return
        if path in loading:raise ValueError('Cyclic native layout reference '+path)
        loading.add(path);key=key or(0x67771f5c,0x0b074e5a,identity(PurePosixPath(path).stem));data=json.loads(read(key))
        layouts[path]=data
        def visit(node):
            # Reference-layout property overrides and animation values can
            # contain art/locales too; they are not only direct children.
            if isinstance(node,str):
                if re.match(r'^(?:\.\./)?Graphics/.+\.png$',node,re.I):art(node)
                ref=re.fullmatch(r'/([^/]+\.json)/(0x[0-9a-f]+)',node,re.I)
                if ref and ref[1]not in tables:
                    name=ref[1];table_key=(0x0a98eaf0,0x02fabf01,identity(PurePosixPath(name).stem))
                    tables[name]=json.loads(read(table_key,locale).decode('utf-8-sig'))
            elif isinstance(node,list):
                for value in node:visit(value)
            elif isinstance(node,dict):
                if node.get('layoutPath'):load_layout(node['layoutPath'])
                if 'tableID'in node and 'stringID'in node:
                    name=node['tableID'];table_key=(0x0a98eaf0,0x02fabf01,identity(PurePosixPath(name).stem))
                    if name not in tables:tables[name]=json.loads(read(table_key,locale).decode('utf-8-sig'))
                for value in node.values():visit(value)
        visit(data);loading.remove(path)
    for path in ['Layouts/GlobalUI/BudgetUI2.js','Layouts/GlobalUI/PopulationUI2.js','Layouts/Palette/BudgetButton.js','Layouts/Palette/PopulationButton.js','Layouts/GlobalUI/SpeedPanel.js']:
        load_layout(path)
    # Construction uses the root category's actual palette-layout property.
    # Unknown resource filenames use a documented browser alias, retaining
    # the unchanged authored tree and its original TGI/hash receipt.
    menus=json.loads((output.parent/'native-menus/catalog.json').read_text(encoding='utf-8'))
    inherited={}
    def flat(key):
        if key in inherited:return inherited[key]
        values=props(read(key));parent=values.get('00b2cccb')
        inherited[key]={**(flat((parent[1]or key[0],parent[2]or key[1],parent[0]))if parent else{}),**values};return inherited[key]
    construction_layouts={}
    for category in menus['toolbar']:
        service=category['service']
        if service not in ['Power','Water','Sewage','Government','Waste Disposal','Fire','Health','Police','Education','Mass Transit','Parks']:continue
        values=flat((0xb1b104,0x09a4ba03,int(category['id'],16)));ref=values['0c22f4de'];key=(ref[1],ref[2],ref[0])
        path='Layouts/Palette/PalettePanel.js'if ref[0]==identity('PalettePanel')else f'Layouts/Browser/Construction-{ref[0]:08x}.js'
        load_layout(path,key);construction_layouts[service]=path
    for path in ['Layouts/Palette/BuildingItemUI.js','Layouts/Palette/PaletteSubCategoryButton.js']:load_layout(path)
    global_key=(0x67771f5c,0x0b074e5a,0x90d2cccc);global_ui=json.loads(read(global_key))
    def find(node,iid):
        if node.get('instanceID')==iid:return node
        return next((result for child in node.get('children',[])if(result:=find(child,iid))is not None),None)
    shared=find(global_ui,795);stats=find(global_ui,42)
    # Preserve the authored global fill/pin geometry, keeping just the HUD
    # controls we can bind. Full panels are mounted separately by the browser.
    stats['children']=[row for row in stats['children']if row['instanceID']in [743,1065,1063,1429,175,615,132,1513]]
    # Animation definitions reference removed controls too. Panel/selection
    # visibility is driven explicitly by the browser adapter until that graph
    # is admitted as a whole; retain the original graph as separate evidence.
    def strip_animation(node):
        if node.get('controlID')==242998440:return
        node.pop('animations',None)
        for child in node.get('children',[]):strip_animation(child)
    strip_animation(stats)
    shared['children']=[stats];shared.pop('animations',None)
    global_ui['children']=[shared];global_ui.pop('animations',None)
    layouts['Layouts/Browser/CityHUD.js']=global_ui
    # Collect its nested layout, locale and art references using the same walk.
    def hud_visit(node):
        if node.get('layoutPath'):load_layout(node['layoutPath'])
        for image in node.get('drawable',{}).get('images',[]):
            if image:art(image)
        for field in ['localeString','tooltipLocaleString']:
            ref=node.get(field)
            if ref and ref['tableID']not in tables:
                name=ref['tableID'];key=(0x0a98eaf0,0x02fabf01,identity(PurePosixPath(name).stem));tables[name]=json.loads(read(key,locale).decode('utf-8-sig'))
        for child in node.get('children',[]):hud_visit(child)
    hud_visit(global_ui)
    controller_key=(0x67771f5c,0x40464200,0x7ccc548c)
    controller=read(controller_key).decode('utf-8-sig')
    population_bindings=dict(re.findall(r'b=a\.FindControlByID\((\d+)\);\s*b\.UpdateLocaleText\(\{pop_info:c\.([A-Za-z0-9_.]+)\}\)',controller))
    if population_bindings.get('253718205')!='residential.data.totalWorkers.value' or population_bindings.get('253718820')!='residential.data.totalShoppers.value':raise ValueError('Unsupported original population controller bindings')
    result=dict(format=1,engine='SCRUI_min.js',styles=css,layouts=layouts,locale=tables,images=images,populationBindings=population_bindings,constructionLayouts=construction_layouts,missingImages=sorted(missing),sources=sources,
        limitations=['Original SCRUI framework and original panel/sub-layouts, skin and English strings. Browser resource URLs and the bounded HUD root are adaptations; original source hashes are retained.',
        'The extracted layouts alone do not implement finance, cohorts, loans, history, demand, native simulation callbacks or traffic. Unsupported data/actions must not display authored sample values as live state.'])
    save('catalog.json',(json.dumps(result,separators=(',',':'))+'\n').encode(),global_key)
    receipt=dict(format=1,files=files,sources=sources,missingImages=sorted(missing))
    (output/'source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();r=recover(a.game_root,a.out)
    print(json.dumps(dict(layouts=len(r['layouts']),localeTables=len(r['locale']),images=sum(value is not None for value in r['images'].values()),unresolvedStylesheetOrLayoutReferences=len(r['missingImages']))))
