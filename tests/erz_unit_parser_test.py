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

if __name__=='__main__':unittest.main()

