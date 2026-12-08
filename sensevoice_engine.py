"""SenseVoice local CPU adapter; only model files are downloaded."""
import os
import re
from types import SimpleNamespace

MODEL_REPO = "csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17"

class SenseVoiceAdapter:
    def __init__(self, recognizer):
        self.recognizer = recognizer

    @classmethod
    def load(cls, language="zh"):
        from huggingface_hub import hf_hub_download
        import sherpa_onnx
        print("Downloading SenseVoice tokens (first run only)...", flush=True)
        tokens = hf_hub_download(repo_id=MODEL_REPO, filename="tokens.txt", token=False)
        print("Downloading SenseVoice INT8 ONNX model (~239 MB, first run only)...", flush=True)
        model = hf_hub_download(repo_id=MODEL_REPO, filename="model.int8.onnx", token=False)
        print("Initializing SenseVoice CPU recognizer...", flush=True)
        recognizer = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=model, tokens=tokens, language=language, use_itn=True,
            num_threads=min(4, os.cpu_count() or 2), provider="cpu",
        )
        return cls(recognizer)

    def transcribe(self, audio, **_kwargs):
        """Match the backend's existing interface; timestamps are whole-chunk estimates."""
        stream = self.recognizer.create_stream()
        stream.accept_waveform(16000, audio)
        self.recognizer.decode_stream(stream)
        text = str(stream.result.text or "").strip()
        # Strip only known SenseVoice metadata tokens, never rewrite speech content.
        text = re.sub(r"<\|(?:zh|en|ja|ko|yue|nospeech|HAPPY|SAD|ANGRY|NEUTRAL|FEARFUL|DISGUSTED|SURPRISED|Speech|Music|BGM|Laughter|Applause|Cry|Sneeze|Breath|Cough|withitn|woitn|EMO_UNKNOWN|Event_UNK)\|>", "", text, flags=re.I).strip()
        return ([SimpleNamespace(start=0.0, end=len(audio)/16000, text=text)] if text else []), None
