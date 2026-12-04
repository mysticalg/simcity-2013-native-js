import json, struct, sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from bootstrap import read_global_state
from recover_globals import initial_wind

def words(*values):return struct.pack('>'+'I'*len(values),*values)

class GlobalState(unittest.TestCase):
    def test_original_zone_table_and_signed_global_values(self):
        folder=Path(__file__).parent/'fixtures'
        raw=(folder/'cape-1026-global-tail.bin').read_bytes()
        state=read_global_state(raw,0)
        self.assertEqual(state['zoneVersion'],3)
        self.assertEqual(state['zoneCount'],4)
        self.assertEqual(len(state['bins']),2426)
        self.assertEqual(state['bins'][0x3136055a],90)
        self.assertEqual(state['bins'][0x66e9b6bc],5)
        self.assertEqual(state['remainingBytes'],276)
        self.assertEqual(state['controlWords'],[0,0])
        # Every possible truncation in the fixed prefix/header is rejected.
        for length in range(12):
            with self.assertRaises(ValueError):read_global_state(raw[:length],0)
        with self.assertRaises(ValueError):read_global_state(raw[:state['consumedBytes']-1],0)

    def test_signed_amounts_and_flags_are_not_invented_capacities(self):
        raw=words(0,0,3,2,10,0xffffffff,11,0x80000000,0xaabbccdd,0x01020304)+b'tail'
        state=read_global_state(raw,0)
        self.assertEqual(state['bins'],{10:-1,11:-2147483648})
        self.assertEqual(state['controlWords'],[0xaabbccdd,0x01020304])
        self.assertEqual(state['remainingBytes'],4)
        self.assertNotIn('capacities',state)

    def test_bad_versions_counts_duplicate_bins_and_zone_slots(self):
        for raw in [words(0,0,4),words(1,0,3),words(0,0,3,16384),
                    words(0,0,3,2,1,0,1,0,0,0),words(1,1,3,1)]:
            with self.assertRaises(ValueError):read_global_state(raw,0)
        for offset in [-1,1.5,100]:
            with self.assertRaises(ValueError):read_global_state(b'',offset)

    def test_wind_missing_values_are_not_defaulted(self):
        with self.assertRaises(ValueError):initial_wind({'amounts':{}})
        self.assertEqual(initial_wind({'amounts':{'3136055a':-90,'66e9b6bc':0}}),{'direction':270,'speed':0})

if __name__=='__main__':unittest.main()
