"""Recover original building/road rollover layouts and owned icon metadata read-only."""
import argparse,hashlib,json,re
from pathlib import Path,PurePosixPath
from dbpf import Package
from properties import props

def identity(name):
    value=0x811c9dc5
    for char in name.lower():value=((value*0x1000193)&0xffffffff)^ord(char)
    return value

def recover(root,output):
    assets=Path(__file__).resolve().parents[1]/'assets';output.mkdir(parents=True,exist_ok=True)
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs=[Package(latest)]+[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_App.package','SimCity_Graphics.package']]
    locale=Package(root/'SimCityData/Locale/en-us/Data.package');owners={};sources={};cache={};images={};layouts={};tables={};missing=set();files={}
    for pack in packs:
        for key in pack.index:owners.setdefault(key,pack)
    label=lambda key:':'.join(f'{n:08x}'for n in key)
    runtime=json.loads((assets/'ui/native-runtime/source.json').read_text());existing={row['tgi']:'ui/native-runtime/'+file for file,row in runtime['files'].items()if file.endswith('.png')}
    def read(key,pack=None):
        pack=pack or owners[key];raw=pack.get(key);sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw));return raw
    def flat(key,seen=()):
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic original inspector properties')
        value=props(read(key));parent=value.get('00b2cccb');cache[key]={**(flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {}),**value};return cache[key]
    def image_key(key):
        raw=read(key)
        if raw[:8]!=b'\x89PNG\r\n\x1a\n':raise ValueError('Original inspector icon is not PNG')
        if label(key)in existing:
            file=existing[label(key)]
            if (assets/file).read_bytes()!=raw:raise ValueError('Original shared inspector image changed')
            return file
        file='resources/'+label(key).replace(':','-')+'-'+hashlib.sha256(raw).hexdigest()[:12]+'.png';target=output/file;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(raw);files[file]=dict(tgi=label(key),sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw));return 'ui/native-inspector/'+file
    def art(path):
        if path in images:return images[path]
        key=(0x2f7d0004,0,identity(PurePosixPath(path).stem))
        if key not in owners:missing.add(path);images[path]=None;return None
        images[path]=image_key(key);return images[path]
    def table(name):
        if name not in tables:tables[name]=json.loads(read((0x0a98eaf0,0x02fabf01,identity(PurePosixPath(name).stem)),locale).decode('utf-8-sig'))
    def load(path,key=None):
        if path in layouts:return
        key=key or(0x67771f5c,0x0b074e5a,identity(PurePosixPath(path).stem));data=json.loads(read(key));layouts[path]=data
        def visit(node):
            if isinstance(node,str):
                if re.match(r'^(?:\.\./)?Graphics/.+\.png$',node,re.I):art(node)
                ref=re.fullmatch(r'/([^/]+\.json)/(0x[0-9a-f]+)',node,re.I)
                if ref:table(ref[1])
            elif isinstance(node,list):
                for child in node:visit(child)
            elif isinstance(node,dict):
                if node.get('layoutPath'):load(node['layoutPath'])
                if 'tableID'in node and 'stringID'in node:table(node['tableID'])
                for child in node.values():visit(child)
        visit(data)
    definitions={};root_layouts={}
    for asset in json.loads((assets/'catalog.json').read_text()):
        unit=flat((0x0b1b104,0x40e0c000,int(asset['unitId'],16)));visual=unit['08e17ed7'];value=flat((visual[1]or 0x0b1b104,visual[2],visual[0]));ref=value.get('0bc5051b')
        if not ref:continue
        path=f'Layouts/Original/Inspector-{ref[0]:08x}.js';load(path,(ref[1],ref[2],ref[0]));root_layouts[path]=ref
        icon=value.get('0cabb2cf');icon_file=image_key((icon[1]or 0x2f7d0004,icon[2],icon[0]))if icon else None
        definitions[asset['id']]=dict(layout=path,visual=visual,icon=icon_file,baseItems=value.get('0cabb2fc',[]),extendedItems=value.get('0cafbdc3',[]),populationItem=value.get('0d7eadac'))
    for path in ['Layouts/Rollovers/RoadSelect.js','Layouts/Rollovers/RolloverItemNormalTextCenter2Row.js','Layouts/Rollovers/RolloverItemSmallTextCenter2Row.js','Layouts/Rollovers/RolloverItemTextRightSmall.js','Layouts/Rollovers/RolloverBlockText1Row2Column.js','Layouts/PopupMenu/PopupMenuItemToggle-onOff.js']:load(path)
    controller_key=(0x67771f5c,0x40464200,0x7ccc548c);controller=read(controller_key).decode('utf-8-sig')
    ids={name:int(value)for name,value in re.findall(r'simcity\.cRolloverUI\.([A-Za-z0-9_]+)=(\d+)',controller)}
    road_ids={name:int(value)for name,value in re.findall(r'simcity\.cRoadSelectUIHandler\.([A-Za-z0-9_]+)=(\d+)',controller)}
    item_names={identity(name):name for name in set(re.findall(r'simcity\.RolloverItems\.([A-Za-z0-9_]+)\s*=',controller))}
    result=dict(format=1,sharedRuntime='ui/native-runtime/catalog.json',layouts=layouts,locale=tables,images=images,assets=definitions,rootLayouts=root_layouts,bindings=ids,roadBindings=road_ids,itemNames={f'{key:08x}':value for key,value in sorted(item_names.items())},missingImages=sorted(missing),sources=sources,
        limitations=['Original building visuals select their inherited rollover layout/icon/item IDs. Current static visual may describe construction state; live native visual-state switching is separate.',
            'The browser binds only existing live inspection fields and commands. Native rollover item simulation, advisers, popup editor, follow cameras and unsupported road beautification are not implemented.'])
    (output/'catalog.json').write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');(output/'source.json').write_text(json.dumps(dict(format=1,files=files,sources=sources,missingImages=sorted(missing)),indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path);parser.add_argument('--out',required=True,type=Path);args=parser.parse_args();result=recover(args.game_root,args.out);print(json.dumps(dict(assets=len(result['assets']),layouts=len(result['layouts']),images=len(result['images']),missingImages=result['missingImages'])))
