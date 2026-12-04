"""Content-address runtime requests so unchanged original assets stay cached."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]/'assets'
files={p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(root.rglob('*')) if p.is_file() and p.name!='cache-manifest.json'}
(root/'cache-manifest.json').write_text(json.dumps(files,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
print(f'Asset cache manifest: {len(files)} files')
