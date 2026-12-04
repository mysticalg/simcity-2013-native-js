"""Recover utility maintenance entry points and their complete compiled branch graph.

Read-only source recovery. Unverified property opcodes are retained, not executed.
"""
import argparse
import hashlib
import json
from pathlib import Path
from dbpf import Package
from properties import props
from erz import Erz

PLAYER = '0c614160'
MAINTENANCE = 0x77612fd4


def recover(root, output):
    latest = max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),
                 key=lambda p: int(p.stem.rsplit('_', 1)[1]))
    packages = [Package(latest), Package(root/'SimCityData/SimCity_Game.package')]
    cache, sources = {}, {}

    def flat(group, identity, stack=()):
        key = (0x00b1b104, group, identity)
        if key in stack:
            raise ValueError('Cyclic maintenance property ancestry')
        if key in cache:
            return cache[key]
        package = next((p for p in packages if key in p.index), None)
        if package is None:
            raise ValueError('Missing maintenance property '+str(key))
        raw = package.get(key)
        values = props(raw)
        parent = values.get('00b2cccb')
        result, origins = ({}, {}) if not parent else flat(parent[2] or group, parent[0], stack+(key,))
        result, origins = dict(result), dict(origins)
        tgi = ':'.join(f'{v:08x}' for v in key)
        result.update(values)
        origins.update({field: tgi for field in values})
        sources[tgi] = dict(package=package.path.name, sha256=hashlib.sha256(raw).hexdigest())
        cache[key] = result, origins
        return result, origins

    library_key = (0x08068aeb, 0x40800200, 0x622b9cd7)
    raw = packages[0].get(library_key)
    engine = Erz(raw)
    bundle, _ = flat(0x40e0c700, MAINTENANCE)
    registrations = {field: bundle[field] for field in [PLAYER, *[f'{v:08x}' for v in range(0x08327d48, 0x08327d5d)],
                         '08080d58', '08080d59', '08080d5a'] if field in bundle}
    pending = [ref[0] for refs in registrations.values() for ref in refs]
    rules = {}
    while pending:
        identity = pending.pop(0)
        if identity == 0 or f'{identity:08x}' in rules:
            continue
        if identity not in engine.units:
            raise ValueError('Missing maintenance continuation '+hex(identity))
        rule = engine.unit_rule(identity)
        rules[rule['id']] = rule
        pending.extend(int(rule[field], 16) for field in ['onSuccessRule', 'onFailRule'])

    catalog = json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text(encoding='utf-8'))
    assets = {}
    fields = ['09ae19d7', '0ad65f07', '0ad65f08', '0cec98ab']
    utility_ids={a['id'] for a in catalog if a['category'] in ['power','water','turbine']}
    for asset in catalog:
        if asset['id'] in utility_ids:utility_ids.update(asset.get('attachments',[]))
    for asset in catalog:
        if asset['id'] not in utility_ids:
            continue
        unit, origins = flat(0x40e0c000, int(asset['unitId'], 16))
        excluded = {ref[0] for ref in unit.get('0a0209b2', [])}
        bundles = []
        for field in ['0a0209a2', '0a0209a3', '0a0209a4', '0a0209a5']:
            for ref in unit.get(field, []):
                if ref[0] not in excluded and ref[0] not in bundles:
                    bundles.append(ref[0])
        if MAINTENANCE not in bundles:
            raise ValueError('Utility no longer enables maintenance provider')
        providers = []
        # This preserves static A2..A5 registration order. Native command dispatch
        # order, core entry handling and side effects are not inferred from it.
        for identity in bundles:
            provider, provider_origins = flat(0x40e0c700, identity)
            if PLAYER in provider:
                providers.append(dict(bundle=f'{identity:08x}', rules=[f'{ref[0]:08x}' for ref in provider[PLAYER]],
                                      source=provider_origins[PLAYER]))
        assets[asset['id']] = dict(unit=asset['unitId'], properties={field: dict(value=unit.get(field),
            source=origins.get(field), present=field in unit) for field in fields},
            enabledBundles=[f'{identity:08x}' for identity in bundles], playerProviders=providers)

    result = dict(format=1, bundle=f'{MAINTENANCE:08x}', playerRule=PLAYER,
        source=dict(package=latest.name, tgi=':'.join(f'{v:08x}' for v in library_key),
                    sha256=hashlib.sha256(raw).hexdigest()),
        provider=bundle, registrations=registrations, rules=rules, assets=assets, sources=sources,
        limitations=[
            'Static registrations and branch closure; not the native scheduler or a verified dispatch order.',
            'Original property and branch records are retained; current bounded interpretations are documented separately.',
            'Player commands have additional providers beyond the switch pair. The live switch implementation remains a partial command.',
            'An absent inherited key is different from a zero resource identity; no category fallback is invented.',
            'No maintenance, jobs, treasury or public city state is changed by this recovery.'
        ])
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8', newline='\n')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1]/'assets/rules/maintenance-source.json')
    args = parser.parse_args()
    result = recover(args.game_root, args.output)
    print(json.dumps(dict(rules=len(result['rules']), assets=len(result['assets']),
                         providers={key: len(value['playerProviders']) for key, value in result['assets'].items()})))
