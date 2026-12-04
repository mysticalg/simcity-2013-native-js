"""Recover the two original adjusted-budget resource rules without changing the installation."""
from pathlib import Path
import hashlib
import json
from dbpf import Package
from erz import Erz
from properties import props

MONEY = 0x37964372
EXPENSES = 0x6DB13D98
INCOME = 0xDEC2928E

def recover(package_path, output):
    package = Package(package_path)
    keys = [k for k in package.index if k[0] == 0x08068AEB]
    if len(keys) != 1:
        raise ValueError('Expected exactly one main compiled rule library')
    key = keys[0]
    data = package.get(key)
    parsed = Erz(data)
    debit = parsed.global_rule(0xC974BE8C)
    credit = parsed.global_rule(0xC8D0B57C)
    expected = [
        [(EXPENSES, 1, 1), (MONEY, 1, 0)],
        [(INCOME, 1, 1), (MONEY, 0, 1)],
    ]
    for rule, signature in zip([debit, credit], expected):
        if [(op['resource'], op['input'], op['output']) for op in rule['operations']] != signature:
            raise ValueError('Adjusted-budget rule signature changed; inspect the new source')
        if rule['flags'] or rule['globalPropertySetsPresent'] or rule['raw'][21] or rule['raw'][25] or rule['fromBinCount'] or rule['applyResource'] or any(rule['testMask'] + rule['setMask']):
            raise ValueError('Budget rule needs unsupported dynamic/flag behavior')
    ids = dict(money=MONEY, adjustedExpenses=EXPENSES, adjustedIncome=INCOME)
    declarations = {name: [] for name in ids}
    for declaration_key in sorted(package.index):
        if declaration_key[:2] != (0x00b1b104, 0x40e0c700):
            continue
        raw = package.get(declaration_key)
        fields = props(raw)
        resources = fields.get('0a8df590', [])
        if not any(ref[0] in ids.values() for ref in resources):
            continue
        capacities, amounts = fields.get('0a8df591'), fields.get('0a8df592')
        if capacities is None or amounts is None or not len(resources) == len(capacities) == len(amounts):
            raise ValueError('Missing original budget global-bin columns')
        for index, resource in enumerate(resources):
            for name, identity in ids.items():
                if resource[0] == identity:
                    declarations[name].append(dict(resource=identity, capacity=capacities[index], amount=amounts[index],
                        source=dict(tgi=':'.join(f'{n:08x}' for n in declaration_key), index=index,
                                    sha256=hashlib.sha256(raw).hexdigest())))
    bins = {}
    for name, rows in declarations.items():
        if not rows or len({(r['capacity'],r['amount']) for r in rows}) != 1:
            raise ValueError('Missing or conflicting original budget global-bin declaration')
        first = rows[0]
        if not 0 <= first['amount'] <= first['capacity'] <= 0x7fffffff:
            raise ValueError('Invalid original budget global-bin declaration')
        bins[name] = dict(resource=first['resource'], capacity=first['capacity'], amount=first['amount'],
                          sources=[row['source'] for row in rows])
    result = dict(format=1, source=dict(package=Path(package_path).name,
        tgi=':'.join(f'{v:08x}' for v in key), bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
        version=parsed.version, unitRules=parsed.unit_count, globalRules=parsed.global_count,
        mapRules=parsed.map_count, zoneRules=parsed.zone_count, exactConsumption=True),
        resources=ids, binDeclarations=bins,
        resourceNames={str(MONEY):'kResourceIDSimoleons', str(EXPENSES):'kResourceIDAdjustedExpenses', str(INCOME):'kResourceIDAdjustedIncome'},
        debit=debit, credit=credit)
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
    return result

if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--game-root', type=Path, required=True)
    ap.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1]/'assets/rules/economy.json')
    args = ap.parse_args()
    latest = max((args.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'), key=lambda p: int(p.stem.rsplit('_', 1)[1]))
    result = recover(latest, args.output)
    print('Recovered original budget rules from', result['source']['sha256'])
