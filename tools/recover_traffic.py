"""Read original eco-path lane tables, unit costs and car-agent speed properties."""
import argparse, hashlib, json, math
from pathlib import Path
from dbpf import Package
from properties import props

def recover(root, output):
    source=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    package=Package(source);graphics=Package(root/'SimCityData/SimCity_Game.package');receipts={};cache={};visual_cache={}
    def visual(group,instance,seen=()):
        key=(0xb1b104,group,instance)
        if key in visual_cache:return visual_cache[key]
        if key in seen:raise ValueError('Cyclic transport visual inheritance')
        if key not in graphics.index:return None
        raw=graphics.get(key);value=props(raw);parent=value.get('00b2cccb')
        base=visual(parent[2] or group,parent[0],seen+(key,)) if parent else {}
        if base is None:raise ValueError('Missing transport visual parent')
        receipts[':'.join(f'{n:08x}' for n in key)]={'package':graphics.path.name,'sha256':hashlib.sha256(raw).hexdigest()}
        visual_cache[key]={**base,**value};return visual_cache[key]
    def flat(group,instance,seen=()):
        if (group,instance) in seen:raise ValueError('Cyclic eco-path inheritance')
        key=(0xb1b104,group,instance)
        if key in cache:return cache[key]
        if key not in package.index:raise ValueError(f'Missing simulation property {key}')
        raw=package.get(key);value=props(raw);parent=value.get('00b2cccb')
        base=flat(parent[2] or group,parent[0],seen+((group,instance),)) if parent else {}
        receipts[':'.join(f'{n:08x}' for n in key)]={'package':source.name,'sha256':hashlib.sha256(raw).hexdigest()}
        cache[key]={**base,**value};return cache[key]
    paths={}
    for instance in [0x82e62ca6,0x173e62c1,0x6f3f4505,0x61dc7636,0x13e5fc33,0x22a85851,0xf8900236,0xe5ce83a6,0x0984f4ed,0x6fb8287e]:
        value=flat(0x40e0c400,instance)
        columns=[value[f'{k:08x}'] for k in range(0x0bd81a2d,0x0bd81a32)]
        if len({len(c) for c in columns})!=1:raise ValueError('Unaligned lane table')
        rows=[]
        for handler,count,width,unknown,offset in zip(*columns):
            if not isinstance(count,int) or count<0 or not all(math.isfinite(x) for x in [width,unknown,offset]):raise ValueError('Invalid native lane row')
            rows.append(dict(handler=handler[0],lanesPerDirection=count,width=width,offset=offset,unknown_0bd81a30=unknown))
        cost=value['0e76a7e2'];resource=value['0e76a7e3'][0]
        if cost<0 or not math.isfinite(cost) or resource!=0x37964372:raise ValueError('Unexpected road construction budget')
        paths[f'{instance:08x}']=dict(rows=rows,definitionWidth=value['09e6794c'],unitCost=cost,costResource=resource,filters=[k[0] for k in value.get('0d6498e8',[])],upgrade=value.get('0da7c920',[0])[0],downgrade=value.get('0ec1e846',[0])[0])
    agents={}
    for t,g,i in package.index:
        if t!=0xb1b104 or g not in [0x40e0c600,0x48e0c600]:continue
        v=flat(g,i)
        if v.get('0a31a734',[0])[0]!=0x54abdf8c:continue
        speed=v.get('0a2f86e4')
        if not isinstance(speed,(int,float)) or not math.isfinite(speed):raise ValueError('Invalid car-agent speed')
        view=visual(g+0x10000,i)
        agents[f'{g:08x}:{i:08x}']={'maxSpeed':speed,'handler':0x54abdf8c,'pathFilterKnown':view is not None,'pathFilter':view['0eb22775'][0] if view and '0eb22775' in view else None}
    result=dict(format=1,paths=paths,carAgents=agents,sources=receipts,limitations=['Lane table fields and agent speed values are recovered; the original movement scheduler, routing costs, lane changes, intersections and congestion are not implemented.','The 0bd81a30 column is retained without interpreting its meaning. Unit-cost arithmetic still uses sampled straight road lengths and provisional rounding, not original grading or bridge charges.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    runtime=dict(format=1,paths=paths,carAgents={'40e0c600:66b91bdf':agents['40e0c600:66b91bdf']})
    output.with_name(output.stem+'-runtime.json').write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/roads/traffic.json');a=ap.parse_args()
    result=recover(a.game_root,a.output);print(json.dumps({'paths':len(result['paths']),'carAgents':len(result['carAgents']),'sourceProperties':len(result['sources'])}))
