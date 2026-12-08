import io
import json
import threading
import unittest
import urllib.request
import urllib.error
import wave
import numpy as np
from types import SimpleNamespace
from asr_server import create_server

class FakeModel:
    def transcribe(self, audio, **kwargs):
        assert audio.dtype == np.float32
        assert audio.ndim == 1
        assert len(audio) == 16000
        assert kwargs["language"] == "zh"
        assert kwargs["beam_size"] == 3
        assert abs(audio[0] - 0.25) < 0.001
        if kwargs["vad_filter"]:
            def fail():
                raise RuntimeError("simulated VAD failure")
                yield
            return fail(), None
        return iter([SimpleNamespace(start=0.1, end=0.8, text="测试字幕 13812345678")]), None

class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server(FakeModel(), "test-token", 0, model_name="small", beam_size=3, chunk_seconds=10)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = "http://127.0.0.1:" + str(cls.server.server_port)
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
    def call(self, path, data=None, token="test-token", origin=None):
        headers = {"Authorization": "Bearer " + token, "Content-Type": "audio/wav"}
        if origin:
            headers["Origin"] = origin
        req = urllib.request.Request(self.base + path, data=data, headers=headers)
        with urllib.request.urlopen(req) as r:
            return json.load(r)
    def test_health(self):
        health = self.call("/health")
        self.assertTrue(health["ready"])
        self.assertEqual((health["model"], health["chunk_seconds"], health["beam_size"]), ("small", 10, 3))
    def test_unauthorized(self):
        with self.assertRaises(urllib.error.HTTPError) as exc:
            self.call("/health", token="bad")
        self.assertEqual(exc.exception.code, 401)
    def test_website_denied(self):
        with self.assertRaises(urllib.error.HTTPError) as exc:
            self.call("/health", origin="https://example.com")
        self.assertEqual(exc.exception.code, 403)
    def test_extension_wav(self):
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(16000)
            w.writeframes(b"\x00\x20" * 16000)
        data = self.call("/transcribe", buf.getvalue(), origin="chrome-extension://" + "a" * 32)
        self.assertEqual(data["segments"][0]["text"], "测试字幕 [手机号]")
    def test_silent_wav(self):
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(16000)
            w.writeframes(b"\x00\x00" * 16000)
        self.assertEqual(self.call("/transcribe", buf.getvalue())["segments"], [])
    def test_bad_wav(self):
        with self.assertRaises(urllib.error.HTTPError) as exc:
            self.call("/transcribe", b"X"*100)
        self.assertEqual(exc.exception.code, 400)

if __name__ == "__main__":
    unittest.main()
