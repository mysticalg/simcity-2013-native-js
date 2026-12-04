"""Recover native city global amounts using existing bootstrap source receipts.

This reads the installation and updates extracted assets only. It never changes
city ownership, player saves, installed game files or unknown native capacities.
"""
import argparse, gzip, hashlib, json
from pathlib import Path
from bootstrap import read_state, read_global_state
from dbpf import Package

WIND_DIRECTION = 0x3136055a
WIND_SPEED = 0x66e9b6bc

def global_document(raw, prefix_bytes, source):
    state = read_global_state(raw, prefix_bytes)
    bins = state.pop('bins')
    return dict(format=1, source=source, **state,
                amounts={f'{id:08x}':amount for id,amount in bins.items()})

def initial_wind(document):
    bins=document['amounts']
    if f'{WIND_DIRECTION:08x}' not in bins or f'{WIND_SPEED:08x}' not in bins:
        raise ValueError('Missing native wind resources')
    return dict(direction=bins[f'{WIND_DIRECTION:08x}'] % 360,
                speed=bins[f'{WIND_SPEED:08x}'])

def recover(root, assets):
    package=Package(root/'SimCityData/SimCityDataEP1.package')
    result=[]
    for path in sorted(assets.glob('*/region.json')):
        manifest=json.loads(path.read_text(encoding='utf-8'))
        for site in manifest['sites']:
            source=manifest['files'][site['paths']]['source']
            key=tuple(int(x,16) for x in source['tgi'])
            raw=gzip.decompress(package.get(key))
            if hashlib.sha256(raw).hexdigest()!=source['decompressedSha256']:
                raise ValueError('Bootstrap changed; re-extract this region before global recovery')
            prefix=read_state(raw)
            if prefix['consumedPrefixBytes']!=source['prefixBytes']:
                raise ValueError('Bootstrap prefix boundary changed')
            receipt=dict(package=package.path.name,**source)
            document=global_document(raw,prefix['consumedPrefixBytes'],receipt)
            name=f'{site["uid"]}-globals.json'
            data=(json.dumps(document,separators=(',',':'))+'\n').encode()
            (path.parent/name).write_bytes(data)
            manifest['files'][name]=dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),source=receipt)
            site['initialGlobals']=name;site['initialWind']=initial_wind(document)
            result.append(dict(template=manifest['id'],uid=site['uid'],bins=len(document['amounts']),wind=site['initialWind'],remainingBytes=document['remainingBytes']))
        manifest['limitations']=[x for x in manifest['limitations'] if not x.startswith('Bootstrap prefix only;')]
        manifest['limitations'].append('Global amounts decoded through zones; native capacities, scheduling and trailing runtime sections remain incomplete.')
        # Idempotent extraction preserves one copy of each limitation.
        manifest['limitations']=list(dict.fromkeys(manifest['limitations']))
        path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',required=True,type=Path)
    parser.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets/regions')
    args=parser.parse_args();print(json.dumps(recover(args.game_root,args.assets),indent=2))
