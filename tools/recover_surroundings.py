"""Sample original regional F0 terrain outside each city, read-only."""
import argparse,hashlib,json,math,struct
from pathlib import Path
from dbpf import Package

def recover(root,regions):
    package=Package(root/'SimCityData/SimCity_RegionTerrain0.package')
    grid=json.loads(Path(__file__).with_name('region-tile-layout.json').read_text())['SHARED_TILE_GRID']
    cache={};sources={}
    def sample(environment,x,y):
        px,py=(x+16384)/8,(y+16384)/8;ix,iy=math.floor(px),math.floor(py);fx,fy=px-ix,py-iy
        def at(x,y):
            if not 0<=x<4096 or not 0<=y<4096:raise ValueError('Outside original regional terrain')
            tile=grid[y//256][x//256];key=(0x03e421f0,environment,tile)
            if key not in cache:
                raw=package.get(key)
                if len(raw)!=131092 or struct.unpack_from('>5I',raw)!=(0,256,256,7,131072):raise ValueError('Changed original terrain format')
                cache[key]=raw[20:];sources[':'.join(f'{n:08x}' for n in key)]=hashlib.sha256(raw).hexdigest()
            return struct.unpack_from('<H',cache[key],((y%256)*256+x%256)*2)[0]
        a,b,c,d=at(ix,iy),at(ix+1,iy),at(ix,iy+1),at(ix+1,iy+1)
        return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy
    for folder in sorted(regions.iterdir()):
        manifest_path=folder/'region.json'
        if not manifest_path.exists():continue
        manifest=json.loads(manifest_path.read_text(encoding='utf-8'));environment=int(manifest['environment'],16);receipts=[]
        for site in manifest['sites']:
            values=[]
            for y in range(-1536,1537,16):
                for x in range(-1536,1537,16):
                    if abs(x)<1024 and abs(y)<1024:continue
                    value=sample(environment,x+site['origin'][0],y+site['origin'][1])
                    values.append(value*manifest['heightScale']+manifest['heightBias']-manifest['seaZ'])
            data=struct.pack('<'+'f'*len(values),*values);filename=f"{site['uid']}-surroundings.f32";(folder/filename).write_bytes(data)
            descriptor=dict(file=filename,format='f32-ring-le',size=193,spacing=16,origin=[-1536,-1536],innerHalfExtent=1024)
            site['surroundings']=descriptor;manifest['files'][filename]=dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
            receipts.append(dict(site=site['uid'],origin=site['origin'],descriptor=descriptor,bytes=len(data),sha256=hashlib.sha256(data).hexdigest()))
        manifest_path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8',newline='\n')
        evidence=dict(format=1,package=package.path.name,sourceSpacing=8,displaySpacing=16,sites=receipts,
            sourceTiles={k:v for k,v in sources.items() if k.split(':')[1]==manifest['environment']},
            limitations=['Original regional samples at 16m display spacing, not native terrain LOD or deformation.',
                'The inner seam uses the current city boundary during rendering; source arrays are never changed.'])
        (folder/'surroundings-source.json').write_text(json.dumps(evidence,indent=2)+'\n',encoding='utf-8',newline='\n')
        print(folder.name,len(receipts),'rings',len(data),'bytes each')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True)
    ap.add_argument('--regions',type=Path,default=Path(__file__).resolve().parents[1]/'assets/regions')
    args=ap.parse_args();recover(args.game_root,args.regions)
