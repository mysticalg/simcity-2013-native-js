"""Recover deterministic secondary-unit attachment tables for bundled buildings."""
from pathlib import Path
import argparse,hashlib,json,math
from dbpf import Package
from properties import props

def recover(root,output):
    packages=[Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))),Package(root/'SimCityData/SimCity_Game.package')]
    cache={};sources={}
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic secondary-unit inheritance')
        p=next((p for p in packages if key in p.index),None)
        if p is None:raise ValueError('Missing secondary-unit property')
        raw=p.get(key);v=props(raw);ref=v.get('00b2cccb');base=flat(ref[2] or group,ref[0],seen+(key,)) if ref else {}
        sources[':'.join(f'{n:08x}' for n in key)]=dict(package=p.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**v};return cache[key]
    assets={}
    catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text(encoding='utf-8'))
    for asset in catalog:
        v=flat(0x40e0c000,int(asset['unitId'],16));ids=v.get('07e0ad0a',[]);columns={key:v.get(key) for key in ['07e0ad0b','08635e13','08635e14','08635e15','0d363df3']}
        if any(rows is not None and len(rows)!=len(ids) for rows in columns.values()):raise ValueError('Unaligned secondary-unit table')
        rows=[]
        for i,ref in enumerate(ids):
            offset=columns['07e0ad0b'][i] if columns['07e0ad0b'] is not None else None
            angle=columns['08635e14'][i] if columns['08635e14'] is not None else None
            rotation=columns['08635e15'][i] if columns['08635e15'] is not None else None
            chance=columns['08635e13'][i] if columns['08635e13'] is not None else 1
            connected=bool(columns['0d363df3'][i]) if columns['0d363df3'] is not None else False
            if not math.isfinite(chance) or not 0<=chance<=1:raise ValueError('Invalid secondary-unit chance')
            rows.append(dict(unitId=f'{ref[0]:08x}',key=ref,offset=offset,angle=angle,rotation=rotation,chance=chance,connected=connected))
        assets[asset['id']]=dict(unitId=asset['unitId'],secondary=rows)
    result=dict(format=1,assets=assets,sources=sources,limitations=['Static base-game secondary-unit declarations, not editable module snap placement.','Raw offsets and rotation columns are retained; model/pivot/world conversion is not established by this table alone.','Non-deterministic child creation, initialization events, active flags and connection notifications require additional engine recovery.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/secondary-units.json');a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps({k:v['secondary'] for k,v in r['assets'].items() if v['secondary']}))
