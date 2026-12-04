import json,struct,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from erz import Erz
FOLDER=Path(__file__).parent/'fixtures'

class GlobalRecord(unittest.TestCase):
    def reader(self):
        row=(FOLDER/'830e6e83.bin').read_bytes()
        data=struct.pack('>3IBI',5,2,14,0,0)+struct.pack('>4I',5,0,8,1)+row+struct.pack('>6I',2,0,0,0,0,0)
        reader=Erz(data)
        evidence=json.loads((FOLDER/'environment-global-source.json').read_text(encoding='utf-8'))
        reader.pool=bytes(evidence['poolOffset'])+(FOLDER/'830e6e83-pool.bin').read_bytes()
        return reader
    def test_original_schedule_and_dynamic_rows(self):
        rule=self.reader().global_rule(0x830e6e83)
        self.assertEqual(rule['schedule']['rate'],16)
        self.assertEqual(rule['schedule']['triggerPeriod'],0xd5a08f93)
        self.assertEqual(rule['fromBinOperations'][2]['targetOperationIndex'],1)
        self.assertEqual(rule['fromBinOperations'][2]['sourceResource'],0x8e25d7fb)
        self.assertEqual(rule['onFailRule'],'00000000')
    def test_truncated_or_excessive_tables_and_nonfinite_schedule(self):
        for offset,count in [(0xffffffff,1),(0,100001)]:
            reader=self.reader();reader.globals[0x830e6e83]['raw'][5:7]=[offset,count]
            with self.assertRaises(ValueError):reader.global_rule(0x830e6e83)
        reader=self.reader();reader.pool=reader.pool[:-1]
        with self.assertRaises(ValueError):reader.global_rule(0x830e6e83)
        reader=self.reader();at=reader.globals[0x830e6e83]['raw'][2]+64
        reader.pool=reader.pool[:at]+struct.pack('<f',float('nan'))+reader.pool[at+4:]
        with self.assertRaises(ValueError):reader.global_rule(0x830e6e83)

if __name__=='__main__':unittest.main()
