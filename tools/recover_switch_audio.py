"""Recover the original UI on/off switch clips through typed Wwise links."""
import argparse,hashlib,json,re,subprocess,wave,struct,math
from pathlib import Path
from dbpf import Package
from wwise_bank import WwiseCatalog

def recover(root,out,scratch,vgmstream,ffmpeg):
    out.mkdir(parents=True,exist_ok=True);scratch.mkdir(parents=True,exist_ok=True)
    game=Package(root/'SimCityData/SimCity_Game.package');key=(0x67771f5c,0x40464200,0x7ccc548c);ui=game.get(key)
    banks=Package(root/'SimCityData/SimCity_Audio_Banks.package');catalog=WwiseCatalog((k,banks.get(k)) for k in banks.index);clips={}
    for label,constant in [('switch-on','kInstanceOnSwitch'),('switch-off','kInstanceOffSwitch')]:
        matches=re.findall(rb'simcity.audio\.'+constant.encode()+rb'=(\d+);',ui)
        if len(matches)!=1:raise ValueError('Ambiguous original UI switch event')
        event=int(matches[0]);path=catalog.direct_clip(event);bank,payload=catalog.media(path['media']);name=str(path['media'])
        source=scratch/(name+'.wem');decoded=scratch/(name+'.wav');source.write_bytes(payload)
        subprocess.run([str(vgmstream),'-o',str(decoded),str(source)],capture_output=True,check=True)
        subprocess.run([str(ffmpeg),'-y','-v','error','-i',str(decoded),'-c:a','libvorbis','-q:a','4',str(out/(label+'.ogg'))],capture_output=True,check=True)
        with wave.open(str(decoded),'rb') as w:
            width=w.getsampwidth();frames=w.getnframes();rate=w.getframerate();channels=w.getnchannels();samples=w.readframes(frames)
        if width!=2:raise ValueError('Unsupported switch decoder sample width')
        values=struct.unpack('<'+'h'*(len(samples)//2),samples)
        if not values or not max(abs(v) for v in values):raise ValueError('Silent original switch clip')
        clips[label]=dict(uiConstant=constant,path=path,mediaBank=list(bank),sourceBytes=len(payload),mediaSha256=hashlib.sha256(payload).hexdigest(),
            frames=frames,sampleRate=rate,channels=channels,peak=max(abs(v) for v in values),
            file=label+'.ogg',bytes=(out/(label+'.ogg')).stat().st_size,sha256=hashlib.sha256((out/(label+'.ogg')).read_bytes()).hexdigest())
    evidence=dict(format=1,uiSource=dict(package=game.path.name,tgi=list(key),sha256=hashlib.sha256(ui).hexdigest()),clips=clips,
        limitations=['Original embedded clips decoded with vgmstream and re-encoded to Vorbis, not lossless WEM playback.',
            'Other Wwise event actions are retained as evidence, not a complete Wwise state/stop-action implementation.'])
    (out/'switch-paths.json').write_text(json.dumps(evidence,indent=2)+'\n',encoding='utf-8',newline='\n')
    print(json.dumps({k:{'event':v['path']['event'],'bytes':v['bytes'],'seconds':v['frames']/v['sampleRate']} for k,v in clips.items()}))
    return evidence

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--vgmstream',type=Path,required=True);ap.add_argument('--ffmpeg',default='ffmpeg')
    ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/audio');ap.add_argument('--scratch',type=Path,required=True)
    a=ap.parse_args();recover(a.game_root,a.output,a.scratch,a.vgmstream,a.ffmpeg)
