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

class AgentTests(unittest.TestCase):
    def reader(self, id):
        import json
        folder=Path(__file__).parent/'fixtures'
        source=json.loads((folder/'agent-tests-source.json').read_text(encoding='utf-8'))['records'][id]
        result=Erz(container([(folder/(id+'.bin')).read_bytes()]))
        result.pool=bytes(source['poolOffset'])+(folder/(id+'-agent-tests.bin')).read_bytes()
        return result

    def test_original_worker_and_bus_require_specific_destination_types_and_ranges(self):
        worker=self.reader('751b1a2c').unit_rule(0x751b1a2c)['agentTests']
        bus=self.reader('03d4180a').unit_rule(0x03d4180a)['agentTests']
        self.assertEqual(len(worker),1)
        self.assertEqual(worker[0]['typeId'],0x1bb6f93b)
        self.assertEqual(worker[0]['range'][0],400)
        self.assertEqual(worker[0]['rangeBits'],[0x43c80000,0x7f7ffffe])
        self.assertEqual(bus[0]['typeId'],0x377aa3b3)
        self.assertEqual(bus[0]['range'][0],0)
        self.assertEqual(bus[0]['rangeBits'],[0,0x7f7ffffe])
        # FLT_MAX and the immediately preceding float are different native cases.
        self.assertNotEqual(worker[0]['range'][1],struct.unpack('<f',struct.pack('<I',0x7f7fffff))[0])

    def test_unknown_truncated_and_nonfinite_agent_tables_fail(self):
        for offset,count in [(0xffffffff,1),(0,100001)]:
            reader=self.reader('751b1a2c');reader.units[0x751b1a2c]['raw'][31:33]=[offset,count]
            with self.assertRaises(ValueError):reader.unit_rule(0x751b1a2c)

        reader=self.reader('751b1a2c');reader.pool=reader.pool[:-1]
        with self.assertRaises(ValueError):reader.unit_rule(0x751b1a2c)
        for low,high in [(float('nan'),1),(0,float('inf')),(2,1)]:
            reader=self.reader('751b1a2c');at=reader.units[0x751b1a2c]['raw'][31]
            reader.pool=reader.pool[:at]+struct.pack('<Iff',0x1bb6f93b,low,high)
            with self.assertRaises(ValueError):reader.unit_rule(0x751b1a2c)

class UnitEvents(unittest.TestCase):
    def reader(self, data, success=True):
        reader=Erz.__new__(Erz)
        raw=[0]*36;raw[2]=raw[13]=raw[31]=0xffffffff
        index=20 if success else 24;raw[index:index+2]=[0,len(data)//12]
        reader.pool=data;reader.units={1:dict(offset=0,raw=raw,transports=[])}
        reader.unit_prop_map={};reader.unit_prop_sets=[]
        return reader

    def test_named_original_alert_and_ui_event_bytes_decode_independently(self):
        import json
        evidence=json.loads((Path(__file__).resolve().parents[1]/'assets/rules/events.json').read_text(encoding='utf-8'))
        self.assertEqual(len(evidence['matches']),40)
        for sample in evidence['matches']:
            raw=bytes.fromhex(sample['bytesHex'])
            reader=self.reader(raw);event=reader.unit_rule(1)['successEvents'][0]
            self.assertEqual(event['type'],sample['event']['type'])
            self.assertEqual(event['flags'],sample['event']['flags'])
            self.assertEqual(event['value'],sample['event']['value'])
            self.assertEqual(event['parameter'],0xffffffff)
            if sample['kind']=='alert':self.assertEqual((event['type'],event['flags']),(2,4))
            else:self.assertEqual((event['type'],event['flags']),(0x84,0))
            failure=self.reader(raw,False).unit_rule(1)
            self.assertEqual(failure['failureEvents'],[event])
            self.assertEqual(failure['successEvents'],[])

    def test_truncated_and_oversized_event_tables_fail(self):
        for index in [20,24]:
            for offset,count in [(0,1),(0xffffffff,1),(0,100001)]:
                reader=self.reader(b'');reader.units[1]['raw'][index:index+2]=[offset,count]
                with self.assertRaises(ValueError):reader.unit_rule(1)

class DynamicBins(unittest.TestCase):
    def test_installed_water_dynamic_row_decodes_and_checks_pool_bounds(self):
        import json
        fixture=json.loads((Path(__file__).parent/'fixtures/water-dynamic.json').read_text())['rule']
        reader=Erz.__new__(Erz)
        reader.unit_prop_map={};reader.unit_prop_sets=[]
        raw=list(fixture['raw']);raw[3]=0;raw[11]=12
        reader.units={int(fixture['id'],16):dict(raw=raw,offset=fixture['byteOffset'],transports=[])}
        reader.pool=struct.pack('<Iii',2079986297,0,999999)+bytes.fromhex('00200000fe5a6a2b')
        parsed=reader.unit_rule(int(fixture['id'],16))
        self.assertEqual(parsed['fromBinOperations'],fixture['fromBinOperations'])
        self.assertEqual(parsed['fromBinOperations'][0]['writeMode'],2)
        reader.pool=reader.pool[:-1]
        with self.assertRaisesRegex(ValueError,'dynamic bin operations'):reader.unit_rule(int(fixture['id'],16))

class ScheduleProperties(unittest.TestCase):
    def test_original_big_endian_schedule_property_op_and_mapping_bounds(self):
        original=(Path(__file__).parent/'fixtures/water-rate-property.bin').read_bytes()
        raw=[0]*36;raw[0]=0x0e1b2486
        for i in [2,3,5,7,9,11,13]:raw[i]=0xffffffff
        def build(index):
            return (struct.pack('>3IBI',5,2,14,0,1)+struct.pack('>36I',*raw)+
                    struct.pack('>6I',5,0,8,0,2,0)+struct.pack('>5I',1,raw[0],index,1,1)+original+struct.pack('>2I',0,0))
        parsed=Erz(build(0)).unit_rule(raw[0])
        op=parsed['propertyOperations'][0]
        self.assertEqual(op['property'],0x0c09da83)
        self.assertEqual((op['multiplier'],op['addend'],op['opId']),(1.0,0.0,0))
        self.assertEqual((op['data32'],op['data16'],op['data8']),(0,0,0))
        with self.assertRaisesRegex(ValueError,'set bounds'):Erz(build(1))
        with self.assertRaises(ValueError):Erz(build(0)[:-3])

if __name__=='__main__':unittest.main()

