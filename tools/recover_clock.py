"""Read the installed simulation tick rate and time-period table."""
from pathlib import Path
import argparse,hashlib,json,math
from dbpf import Package
from properties import props

def recover(root,output):
 p=Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
 key=(0xb1b104,0x40800200,0x622b9cd7);raw=p.get(key);v=props(raw)
 rate=v['07e0ac04'];ids=v['083950bc'];lengths=v['083950bd'];phases=v['083950be']
 if not len(ids)==len(lengths)==len(phases) or not math.isfinite(rate) or rate<=0:raise ValueError('Invalid native period table')
 periods=[]
 for ref,seconds,phase in zip(ids,lengths,phases):
  if not math.isfinite(seconds) or seconds<=0 or not math.isfinite(phase):raise ValueError('Invalid native period')
  periods.append(dict(id=f'{ref[0]:08x}',seconds=seconds,ticks=rate*seconds,phase=phase))
 r=dict(format=1,source=dict(package=p.path.name,tgi=':'.join(f'{x:08x}' for x in key),sha256=hashlib.sha256(raw).hexdigest()),tickRate=rate,dayPeriod='12952639',periods=periods,limitations=['Configured base tick rate, not measured wall-clock performance.','Speed multipliers and scheduler phase are separate from the period table.'])
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(r,indent=2)+'\n',encoding='utf-8',newline='\n');return r
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/clock.json');a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps(r))
