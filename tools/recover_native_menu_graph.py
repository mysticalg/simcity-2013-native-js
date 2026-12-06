"""Recover native service categories separately from unit-editor palettes."""
import argparse
import hashlib
import json
import sqlite3
from pathlib import Path
from dbpf import Package
from properties import props

def recover(root,assets):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs=[Package(latest),*[Package(root/'SimCityData'/n)for n in ['SimCity_Game.package','SimCity_App.package','SimCity_Graphics.package']]]
    locale=Package(root/'SimCityData/Locale/en-us/Data.package');owners={}
    for p in packs:
        for k in p.index:owners.setdefault(k,p)
    cache={};sources={};tables={};images=[];missing=[]
    def label(k):return ':'.join(f'{n:08x}'for n in k)
    def source(p,k,raw):sources[label(k)]=dict(package=p.path.name,sha256=hashlib.sha256(raw).hexdigest())
    def flat(k,seen=()):
        if k in cache:return cache[k]
        if k in seen:raise ValueError('Cyclic native menu inheritance')
        p=owners[k];raw=p.get(k);v=props(raw);parent=v.get('00b2cccb')
        inherited=flat((parent[1]or k[0],parent[2]or k[1],parent[0]),seen+(k,))if parent else {}
        source(p,k,raw);cache[k]={**inherited,**v};return cache[k]
    def title(ref):
        if not ref:return None
        table,entry=ref[0]
        if table not in tables:
            k=next(k for k in locale.index if k[0]==0xa98eaf0 and k[2]==table);raw=locale.get(k)
            tables[table]=json.loads(raw.decode('utf-8-sig'));source(locale,k,raw)
        return tables[table].get(f'0x{entry:08X}')or tables[table].get(f'0x{entry:08x}')
    existing={row['tgi']:row['file']for row in json.loads((assets/'ui/native-toolbar/source.json').read_text())['images']}
    def image(ref):
        if not ref:return None
        k=(ref[1]or 0x2f7d0004,ref[2],ref[0])
        if label(k)in existing:return existing[label(k)]
        if k not in owners:missing.append(label(k));return None
        p=owners[k];raw=p.get(k)
        if raw[:8]!=b'\x89PNG\r\n\x1a\n':missing.append(label(k));return None
        file='ui/native-menus/'+label(k).replace(':','-')+'.png';(assets/file).write_bytes(raw)
        images.append(dict(file=file,tgi=label(k),package=p.path.name,sha256=hashlib.sha256(raw).hexdigest()));return file
    (assets/'ui/native-menus').mkdir(parents=True,exist_ok=True)
    catalog=json.loads((assets/'catalog.json').read_text());by_unit={int(a['unitId'],16):a for a in catalog}
    roots=json.loads((assets/'ui/road-menu/source.json').read_text())['commonCategoryParents'];roots['Parks']='07049250'
    palette_key=(0xb1b104,0x09a4ba02,0x57572dac)
    palette=flat(palette_key);root_refs=palette['09a4a024'];debug=palette['0d115956']
    if len(root_refs)!=len(debug):raise ValueError('Native palette/debug columns differ')
    services={};categories={};toolbar=[]
    for ref,is_debug in zip(root_refs,debug):
        if is_debug:continue
        key=(0xb1b104,0x09a4ba03,ref[0]);value=flat(key);icons=value.get('0ab8c50c',[])
        icon_files=[image(icon)if icon[1]in [0,0x2f7d0004]else None for icon in icons]
        row=dict(id=f'{ref[0]:08x}',name=title(value.get('0c2bf463')),icons=icon_files,iconKeys=icons,categories=[])
        if not row['name']:raise ValueError('Missing native toolbar label '+label(key))
        child_group=value.get('0c2585b1')
        children=[k for k in owners if k[:2]==(0xb1b104,child_group)]if child_group else [key]
        for k in children:
            v=flat(k);name=title(v.get('0c2bf463'))
            if not name:raise ValueError('Missing native category label '+label(k))
            icons=v.get('0ab8c50c',[])
            category=dict(id=f'{k[2]:08x}',name=name,order=v.get('cdcef1af',0),layer=v.get('0aeb8aa4'),icons=[image(icon)if icon[1]in [0,0x2f7d0004]else None for icon in icons],iconKeys=icons,items=[])
            categories[category['id']]=category;row['categories'].append(category['id'])
        row['categories'].sort(key=lambda key:(categories[key]['order'],key))
        matches=[service for service,identity in roots.items()if identity in row['categories']]
        if len(matches)>1:raise ValueError('Ambiguous native service binding '+row['name'])
        row['service']=matches[0]if matches else {'ac12c904':'Roads','3193c0be':'Zones','d8f2b788':'Bulldoze','9b7c811f':'Disasters'}.get(row['id'])
        if row['service']:services[row['service']]=row['categories']
        toolbar.append(row)
    # Use the actual category-button layout's art and dimensions. The older
    # btn_hud_category_* assets belong to different HUD controls.
    layout_key=(0x67771f5c,0x0b074e5a,0x6c065610);layout_owner=owners[layout_key];layout_raw=layout_owner.get(layout_key)
    layout=json.loads(layout_raw);source(layout_owner,layout_key,layout_raw)
    buttons={}
    def visit(node):
        if node.get('type')=='cButton':buttons[node['controlID']]=node
        for child in node.get('children',[]):visit(child)
    visit(layout)
    registry=sqlite3.connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite')
    def named_image(path):
        name=Path(path).stem;rows=registry.execute('select id from Instances where lower(name)=?',(name.lower(),)).fetchall()
        ids={r[0]&0xffffffff for r in rows}
        if len(ids)!=1:raise ValueError('Ambiguous native layout image '+path)
        return image([next(iter(ids)),0x2f7d0004,0])
    def button_style(node):
        return dict(left=node['left'],top=node['top'],width=node['width'],height=node['height'],images=[named_image(path)if path else None for path in node['drawable']['images']])
    toolbar_style=dict(normal=button_style(buttons[161711552]),selected=button_style(buttons[228930836]))
    entries={};editors={}
    for k in sorted(k for k in owners if k[:2]==(0xb1b104,0x09878a01)):
        v=flat(k);parents=v.get('0db9fc63',[]);orders=v.get('0dc1e3e0',[]);unit=v.get('0975695f')
        if not unit or not isinstance(parents,list):continue
        is_root=any(f'{ref[0]:08x}'in categories for ref in parents)
        asset=by_unit.get(unit[0]);editor_parents=[ref for ref in parents if (0xb1b104,0x09a4ba03,ref[0])in owners]
        # Only editor items with a currently bundled asset need browser metadata.
        if not is_root and not(asset and editor_parents):continue
        if len(parents)!=len(orders):raise ValueError('Native parent/order mismatch '+label(k))
        name=title(v.get('0a09f5fa'))
        if not name:raise ValueError('Missing native menu item label '+label(k))
        row=dict(id=f'{k[2]:08x}',name=name,unit=f'{unit[0]:08x}',asset=asset['id']if asset else None,icon=image(v.get('0977aa8f')),parents=[f'{ref[0]:08x}'for ref in parents],orders=orders)
        entries[row['id']]=row
        for index,ref in enumerate(parents):
            identity=f'{ref[0]:08x}'
            if identity in categories:categories[identity]['items'].append(dict(entry=row['id'],order=orders[index]))
            elif ref in editor_parents:
                ek=(0xb1b104,0x09a4ba03,ref[0]);flat(ek)
                editors.setdefault(identity,dict(id=identity,items=[]))['items'].append(dict(entry=row['id'],order=orders[index]))
    for row in [*categories.values(),*editors.values()]:row['items'].sort(key=lambda item:(item['order'],item['entry']))
    result=dict(format=1,toolbar=toolbar,toolbarStyle=toolbar_style,services=services,categories=categories,entries=entries,editorPalettes=editors)
    (assets/'ui/native-menus/catalog.json').write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    receipt=dict(**result,sources=sources,images=list({r['file']:r for r in images}.values()),missingImages=sorted(set(missing)),limitations=['Category and editor-palette identity, membership and per-parent order are original data. Editor palettes are not top-level service inventories.','Only menu entries bound to bundled building assets can dispatch placement. Other original entries remain unavailable.','Editor attachment geometry/commands, unlock conditions and full original service simulation are not established by this graph.'])
    (assets/'ui/native-menus/source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');a=p.parse_args();r=recover(a.game_root,a.assets);print(json.dumps(dict(services=len(r['services']),categories=len(r['categories']),entries=len(r['entries']),editors=len(r['editorPalettes']))))
