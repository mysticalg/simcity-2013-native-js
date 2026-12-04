import struct,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from wwise_bank import WwiseBank,WwiseCatalog
FIXTURE=Path(__file__).parent/'fixtures/ui-direct-sound.bnk'

class DirectSounds(unittest.TestCase):
    def test_original_event_action_sound_and_nonplay_action(self):
        bank=WwiseBank(FIXTURE.read_bytes());path=bank.direct_clip(3694329007)
        self.assertEqual(path['action'],808121670);self.assertEqual(path['sound'],893188998)
        self.assertEqual(path['media'],402690466)
        self.assertEqual(path['otherActions'],[dict(id=949683784,scope=4,command=18)])
    def test_unrelated_bytes_cannot_be_treated_as_references(self):
        bank=WwiseBank(FIXTURE.read_bytes())
        bank.objects[808121670]['body']=b'\x03\x04'+struct.pack('<I',0)+b'\0\0'+struct.pack('<I',893188998)
        with self.assertRaises(ValueError):bank.direct_clip(3694329007)
    def test_version_truncation_and_duplicate_chunks(self):
        data=FIXTURE.read_bytes()
        for damaged in [data[:-1],data[:8],data[:8]+struct.pack('<I',66)+data[12:],data+data[:24]]:
            with self.assertRaises(ValueError):WwiseBank(damaged)
    def test_ambiguous_definitions_are_not_resolved_by_larger_record(self):
        data=FIXTURE.read_bytes();bank=WwiseBank(data);at=bank.objects[893188998]['offset']+9
        changed=data[:at]+bytes([data[at]^1])+data[at+1:]
        catalog=WwiseCatalog([('first',data),('second',changed)])
        with self.assertRaises(ValueError):catalog.direct_clip(3694329007)
        self.assertEqual(WwiseCatalog([('first',data),('second',data)]).direct_clip(3694329007)['media'],402690466)
    def test_media_bounds_and_absence(self):
        bank=WwiseBank(FIXTURE.read_bytes())
        with self.assertRaises(ValueError):bank.media_bytes(402690466)
        bank.media[1]=(0,4);bank.chunks[b'DATA']=(0,b'abcd')
        self.assertEqual(bank.media_bytes(1),b'abcd')
        bank.media[1]=(2,4)
        with self.assertRaises(ValueError):bank.media_bytes(1)

if __name__=='__main__':unittest.main()
