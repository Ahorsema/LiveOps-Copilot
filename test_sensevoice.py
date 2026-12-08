import unittest
import numpy as np
from sensevoice_engine import SenseVoiceAdapter
from types import SimpleNamespace

class FakeStream:
    def accept_waveform(self, rate, audio):
        assert rate == 16000
        assert isinstance(audio, np.ndarray)
        assert len(audio) == 160000
        self.result = SimpleNamespace(text="<|zh|><|NEUTRAL|><|Speech|>商品到手价499元")

class FakeRecognizer:
    def create_stream(self):
        return FakeStream()
    def decode_stream(self, stream):
        pass

class TestSenseVoice(unittest.TestCase):
    def test_adapter(self):
        adapter=SenseVoiceAdapter(FakeRecognizer())
        seg,_=adapter.transcribe(np.zeros(160000,dtype=np.float32))
        self.assertEqual(seg[0].text,"商品到手价499元")
        self.assertEqual(seg[0].start,0)
        self.assertEqual(seg[0].end,10)

if __name__=='__main__':
    unittest.main()
