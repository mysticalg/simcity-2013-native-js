"""Recover the two original adjusted-budget resource rules without changing the installation."""
from pathlib import Path
import hashlib
import json
from dbpf import Package
from erz import Erz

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
        if rule['fromBinCount'] or rule['applyResource'] or any(rule['testMask'] + rule['setMask']):
            raise ValueError('Budget rule needs unsupported dynamic/flag behavior')
    result = dict(format=1, source=dict(package=Path(package_path).name,
        tgi=':'.join(f'{v:08x}' for v in key), bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
        version=parsed.version, unitRules=parsed.unit_count, globalRules=parsed.global_count,
        mapRules=parsed.map_count, zoneRules=parsed.zone_count, exactConsumption=True),
        resources=dict(money=MONEY, adjustedExpenses=EXPENSES, adjustedIncome=INCOME),
        resourceNames={str(MONEY):'kResourceIDSimoleons', str(EXPENSES):'kResourceIDAdjustedExpenses', str(INCOME):'kResourceIDAdjustedIncome'},
        debit=debit, credit=credit)
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(json.dumps(result, indent=2) + '\n')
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
