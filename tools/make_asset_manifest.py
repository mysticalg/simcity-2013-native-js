"""Content-address runtime requests so unchanged original assets stay cached."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]/'assets'
files={}
for p in sorted(root.rglob('*')):
    if not p.is_file() or p.name=='cache-manifest.json':continue
    data=p.read_bytes()
    # Extractors on Windows can produce CRLF before Git applies eol=lf.
    # Hash the bytes that both local servers and fresh Linux checkouts serve.
    if p.suffix=='.json' and b'\r\n' in data:
        data=data.replace(b'\r\n',b'\n');p.write_bytes(data)
    files[p.relative_to(root).as_posix()]=hashlib.sha256(data).hexdigest()
(root/'cache-manifest.json').write_text(json.dumps(files,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
print(f'Asset cache manifest: {len(files)} files')
