import struct,sys,unittest,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from erz import Erz
class ZoneSchedules(unittest.TestCase):
 def reader(self,offset=0):
  result=object.__new__(Erz)
  result.zones={1:{'header':(struct.pack('>3I',1,0,offset)+bytes(9)).hex()}}
  result.pool=struct.pack('<3i3I6ffIiff',0,16,2,311764537,0,0,10/24,17/24,0,0,0,0,-1,0,0,0,1)
  return result
 def test_common_schedule_and_optional_sentinel(self):
  schedule=self.reader().zone_schedule(1)
  self.assertEqual(schedule['rate'],16);self.assertEqual(schedule['counterOffset'],2)
  self.assertAlmostEqual(schedule['windows'][0]['start'],10/24,places=6)
  self.assertAlmostEqual(schedule['windows'][0]['end'],17/24,places=6)
  self.assertIsNone(self.reader(0xffffffff).zone_schedule(1))
 def test_truncated_and_nonfinite_schedules_reject(self):
  with self.assertRaisesRegex(ValueError,'bounds'):self.reader(1).zone_schedule(1)
  r=self.reader();r.pool=r.pool[:24]+struct.pack('<f',math.nan)+r.pool[28:]
  with self.assertRaisesRegex(ValueError,'Invalid zone'):r.zone_schedule(1)
if __name__=='__main__':unittest.main()
