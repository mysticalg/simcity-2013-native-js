"""Recover the installed palette-building normal blend/unpack shader receipt."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
def recover(root,out):
 p=Package(root/'SimCityData/SimCity_App.package');key=(0x469a3f7,0x40212002,2);raw=p.get(key);start=raw.index(b'float4 normalMapBase = tex2Dgrad( normalMapSampler, baseUv,');end=raw.index(b'\x00',start);clip=raw[start:end]
 required=[b'lerp( normalMapBase, normalMapTop, facadeTintValues.a )',b'normalMap.rgb * 2 - 0.9985',b'ApplyNormalMap( worldNormal, worldTangent, nmapNormal )']
 if not all(k in clip for k in required):raise ValueError('Original building normal helper changed')
 out.mkdir(parents=True,exist_ok=True);glsl='// Original normal atlas blend and decode; tangent frame is supplied by Three.js.\nvec3 scBuildingNormal(vec4 base,vec4 top,float alpha){\n vec4 sampled=mix(base,top,alpha);\n return sampled.rgb*2.0-.9985;\n}\n';file=out/'building-normal.glsl';file.write_text(glsl,encoding='utf-8',newline='\n')
 receipt=dict(format=1,source=dict(package=p.path.name,tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(raw).hexdigest()),sample=dict(offset=start,bytes=len(clip),sha256=hashlib.sha256(clip).hexdigest(),text=clip.decode('ascii')),runtime=dict(file='materials/building-normal.glsl',sha256=hashlib.sha256(file.read_bytes()).hexdigest()),limitations=['Authored diffuse/palette selection is retained. Normal blend/decode are original; the Three.js derivative tangent frame and lighting remain browser adaptations.','Native relief mapping, interior mapping, specular/environment lighting and native material variation are not all implemented.'])
 (out/'building-normal-source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n');print('Recovered source building normal blend',start,len(clip))
if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/materials');a=ap.parse_args();recover(a.game_root,a.output)
