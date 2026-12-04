import json,struct,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rw4_animation import read_clip

class NativeRotorClip(unittest.TestCase):
    def setUp(self):
        folder=Path(__file__).resolve().parents[1]
        self.data=(folder/'tests/fixtures/wind-rotor-clip.bin').read_bytes()
        self.evidence=json.loads((folder/'assets/animations/wind-turbine.json').read_text(encoding='utf-8'))
        self.base=self.evidence['clipPayload']['base']

    def test_original_clip_retains_two_channels_without_reading_padding_as_motion(self):
        clip=read_clip(self.data,self.base)
        self.assertEqual(clip,self.evidence['clip'])
        self.assertEqual(clip['skeleton'],'2cc62f0f')
        self.assertEqual(clip['length'],1.1979167461395264)
        self.assertEqual([len(c['keys']) for c in clip['channels']],[2,2])
        self.assertEqual(clip['channels'][1]['keys'][1]['rotation'],[0,0.13052618503570557,0,0.9914448857307434])

    def test_bad_headers_pointers_formats_and_keys_are_rejected(self):
        with self.assertRaises(ValueError):read_clip(self.data[:47],self.base)
        for offset,value in [(0,0),(24,3),(60,8),(64,0x601)]:
            data=bytearray(self.data);struct.pack_into('<I',data,offset,value)
            with self.assertRaises(ValueError):read_clip(data,self.base)
        data=bytearray(self.data);struct.pack_into('<f',data,80,float('nan'))
        with self.assertRaises(ValueError):read_clip(data,self.base)

if __name__=='__main__':unittest.main()
