"""Recover the original Latin UI fonts and their installed UI usage receipts."""
import argparse
import hashlib
import json
from pathlib import Path
from dbpf import Package


def recover(root, output):
    app = Package(root / 'SimCityData/SimCity_App.package')
    game = Package(root / 'SimCityData/SimCity_Game.package')
    usage = []
    for package, key in [(app, (0x67771f5c, 0x40464200, 0x696447ea)),
                         (game, (0x67771f5c, 0x40464200, 0x7ccc548c))]:
        raw = package.get(key)
        literal = b'"font-family":"EAAGSimCityStdBk"'
        if literal not in raw:
            raise ValueError('Original UI font-family usage changed')
        usage.append(dict(package=package.path.name,
                          tgi=':'.join(f'{n:08x}' for n in key),
                          sha256=hashlib.sha256(raw).hexdigest(),
                          literal=literal.decode(), matches=raw.count(literal)))
    output.mkdir(parents=True, exist_ok=True)
    fonts = []
    for weight, identity in [(400, 0x58ac109e), (700, 0x851f8484)]:
        key = (0x276ca4b9, 0x0ce7480e, identity)
        raw = app.get(key)
        if raw[:4] != b'\x00\x01\x00\x00':
            raise ValueError('Expected the original TrueType font')
        digest = hashlib.sha256(raw).hexdigest()
        file = f'ea-simcity-{weight}-{digest[:12]}.ttf'
        (output / file).write_bytes(raw)
        fonts.append(dict(file=file, weight=weight, bytes=len(raw), sha256=digest,
                          package=app.path.name,
                          tgi=':'.join(f'{n:08x}' for n in key)))
    result = dict(format=1, family='EAAGSimCityStdBk', fonts=fonts, usage=usage,
                  scope='Unmodified original regular/bold Latin UI fonts. Other-script fonts use browser fallback; no system fonts or external font service.')
    (output / 'source.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', required=True, type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'assets/ui/fonts')
    args = parser.parse_args()
    result = recover(args.game_root, args.output)
    print(json.dumps(dict(fonts=len(result['fonts']), bytes=sum(f['bytes'] for f in result['fonts']))))
