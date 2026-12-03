import struct,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from erz import Erz

def container(records):
    # Empty remaining sections isolate native UnitRule record boundaries.
    return struct.pack('>3IBI',5,2,14,0,len(records))+b''.join(records)+struct.pack('>10I',5,0,8,0,2,0,0,0,0,0)

class UnitRecords(unittest.TestCase):
    def test_original_transport_rows_precede_final_agent_and_handler(self):
        folder=Path(__file__).parent/'fixtures'
        root=(folder/'07a49947.bin').read_bytes();launch=(folder/'751b1a2c.bin').read_bytes()
        parsed=Erz(container([launch,root]))
        row=parsed.units[0x751b1a2c]
        self.assertEqual(row['raw'][34],0x66b91bdf)
        self.assertEqual(row['raw'][35],0x54abdf8c)
        self.assertEqual(row['transports'][0],{'sink':464976187,'life':[-1.0,-1.0]})
        self.assertEqual(len(row['transports']),4)
        self.assertEqual(parsed.units[0x07a49947]['raw'][19],0xf0a4d812)
    def test_truncated_unit_transport_is_rejected(self):
        data=(Path(__file__).parent/'fixtures/751b1a2c.bin').read_bytes()
        with self.assertRaises(ValueError):Erz(container([data[:-3]]))

class DynamicBins(unittest.TestCase):
    def test_installed_water_dynamic_row_decodes_and_checks_pool_bounds(self):
        import json
        fixture=json.loads((Path(__file__).parent/'fixtures/water-dynamic.json').read_text())['rule']
        reader=Erz.__new__(Erz)
        raw=list(fixture['raw']);raw[3]=0;raw[11]=12
        reader.units={int(fixture['id'],16):dict(raw=raw,offset=fixture['byteOffset'],transports=[])}
        reader.pool=struct.pack('<Iii',2079986297,0,999999)+bytes.fromhex('00200000fe5a6a2b')
        parsed=reader.unit_rule(int(fixture['id'],16))
        self.assertEqual(parsed['fromBinOperations'],fixture['fromBinOperations'])
        self.assertEqual(parsed['fromBinOperations'][0]['writeMode'],2)
        reader.pool=reader.pool[:-1]
        with self.assertRaisesRegex(ValueError,'dynamic bin operations'):reader.unit_rule(int(fixture['id'],16))

if __name__=='__main__':unittest.main()

