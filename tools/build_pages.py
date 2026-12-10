"""Build the self-contained GitHub Pages frontend; never needs the game server."""
import argparse,shutil,subprocess,json,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--out',required=True);a=p.parse_args()
out=Path(a.out).resolve()
if out==root or root in out.parents: raise SystemExit('Use a separate build directory outside the repository')
if out.exists(): raise SystemExit('Choose a fresh output directory')
sha=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
out.mkdir(parents=True)
for folder in ['src','assets','vendor']:shutil.copytree(root/folder,out/folder)
shutil.copy2(root/'style.css',out/'style.css')
html=(root/'region.html').read_text(encoding='utf-8').replace('__SIMCITY_BUILD__',sha).replace('data-multiplayer="true"','data-multiplayer="true" data-independent="true"')
#Pin every source module, including newly connected simulation owners, to
#this release. GitHub Pages otherwise may cache an unversioned child module
#while its parent has already updated.
def pin_modules(match):
    value=json.loads(match.group(2))
    for source in sorted((root/'src').rglob('*.js')):
        name='./'+source.relative_to(root).as_posix()
        value['imports'][name]=name+'?v='+sha
    return match.group(1)+json.dumps(value,indent=2)+match.group(3)
html=re.sub(r'(<script type="importmap">)([\s\S]*?)(</script>)',pin_modules,html,count=1)
version=json.loads((root/'package.json').read_text(encoding='utf-8'))['version']
html=re.sub(r'(data-game-version[^>]*>)[^<]*',lambda match:match[1]+'Version '+version,html)
for name in ['index.html','region.html']:(out/name).write_text(html,encoding='utf-8',newline='\n')
(out/'.nojekyll').write_text('',encoding='utf-8')
print('Pages frontend built',sha)
