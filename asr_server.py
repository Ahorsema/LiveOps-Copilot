"""LiveOps local-only ASR. No saved recordings; one authenticated loopback client."""
import argparse
import hmac
import io
import math
import json
import os
import re
import secrets
import threading
import traceback
import time

import numpy as np
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

MAX_BYTES = 512_000
EXTENSION_ORIGIN = re.compile(r"chrome-extension://[a-p]{32}\Z")
def create_server(model, token, port=8765, model_name="base", beam_size=1, chunk_seconds=6):
    lock = threading.Lock()
    analysis_lock = threading.Lock()
    vad_enabled = not model_name.startswith("SenseVoice")

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            pass  # No audio, transcriptions, tokens or request logging.

        def origin(self):
            origin = self.headers.get("Origin", "")
            return origin if EXTENSION_ORIGIN.fullmatch(origin) else None

        def allowed(self):
            origin = self.headers.get("Origin", "")
            return not origin or bool(self.origin())

        def auth(self):
            return hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + token)

        def common(self):
            if str(self.headers.get("Host", "")).split(":")[0] != "127.0.0.1":
                self.reply(403, {"error": "loopback host required"})
                return False
            if not self.allowed():
                self.reply(403, {"error": "origin not allowed"})
                return False
            return True

        def cors(self):
            if self.origin():
                self.send_header("Access-Control-Allow-Origin", self.origin())
                self.send_header("Vary", "Origin")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
                self.send_header("Access-Control-Allow-Private-Network", "true")

        def reply(self, status, obj=None):
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8") if obj is not None else b""
            self.send_response(status)
            self.cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def do_OPTIONS(self):
            if self.common():
                self.reply(204)

        def do_GET(self):
            if not self.common():
                return
            if not self.auth():
                return self.reply(401, {"error": "wrong connection code"})
            if urlsplit(self.path).path != "/health":
                return self.reply(404, {"error": "not found"})
            self.reply(200, {"service": "liveops-asr", "ready": True, "model": model_name, "beam_size": beam_size, "chunk_seconds": chunk_seconds})

        def do_analysis(self):
            from llm_analysis import run_analysis, sanitize_input
            import urllib.error
            if self.headers.get("Content-Type", "").split(";")[0] != "application/json":
                return self.reply(415, {"error": "JSON required"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 1 <= length <= 160000:
                    return self.reply(413, {"error": "analysis request too large"})
                self.connection.settimeout(15)
                payload = json.loads(self.rfile.read(length))
                sanitize_input(payload)
            except (ValueError, OSError, TypeError):
                return self.reply(400, {"error": "invalid analysis data"})
            if not analysis_lock.acquire(blocking=False):
                return self.reply(429, {"error": "another analysis is running"})
            try:
                result = run_analysis(payload)
                self.reply(200, {"analysis": result, "model": payload["model"]})
            except urllib.error.HTTPError as e:
                self.reply(502, {"error": "Ollama request failed", "detail": "请确认已下载所选模型（本地服务返回 " + str(e.code) + "）"})
            except (urllib.error.URLError, TimeoutError):
                self.reply(503, {"error": "Ollama unavailable", "detail": "请启动 Ollama 并确认模型已下载；电脑较慢时可以选轻量模型。"})
            except Exception as e:
                print("Analysis failed:", type(e).__name__, flush=True)
                self.reply(500, {"error": "invalid model response", "detail": "模型没有返回有效结构化结果，请重试或使用手动提示词。"})
            finally:
                analysis_lock.release()

        def do_POST(self):
            nonlocal vad_enabled
            if not self.common():
                return
            if not self.auth():
                return self.reply(401, {"error": "wrong connection code"})
            if urlsplit(self.path).path == "/analysis":
                return self.do_analysis()
            if urlsplit(self.path).path != "/transcribe":
                return self.reply(404, {"error": "not found"})
            if self.headers.get("Content-Type", "").split(";")[0] != "audio/wav":
                return self.reply(415, {"error": "WAV required"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                length = 0
            if not 44 <= length <= MAX_BYTES:
                return self.reply(413, {"error": "invalid length"})
            self.connection.settimeout(15)
            try:
                data = self.rfile.read(length)
                with wave.open(io.BytesIO(data), "rb") as wav:
                    duration = wav.getnframes() / wav.getframerate()
                    if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, 16000) or not 0 < duration <= 10:
                        raise ValueError("invalid PCM")
                    pcm = wav.readframes(wav.getnframes())
                    if len(pcm) != wav.getnframes() * 2:
                        raise ValueError("truncated PCM")
            except (ValueError, EOFError, wave.Error, OSError):
                return self.reply(400, {"error": "invalid audio format"})
            if not lock.acquire(blocking=False):
                return self.reply(429, {"error": "recognizer busy"})
            try:
                started = time.monotonic()
                # The browser already generates mono 16 kHz PCM WAV.
                # Pass a float32 waveform directly: no PyAV/FFmpeg decoding needed.
                audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / np.float32(32768.0)
                # Diagnostics are numerical only and never save the original audio.
                peak = float(np.max(np.abs(audio)))
                rms = float(np.sqrt(np.mean(np.square(audio), dtype=np.float64)))
                signal = {"rms_dbfs": round(20 * math.log10(max(rms, 1e-6)), 1),
                          "peak_dbfs": round(20 * math.log10(max(peak, 1e-6)), 1)}
                if not np.any(audio):
                    return self.reply(200, {"segments": [], "processing_seconds": 0, "signal": signal})
                def recognize(use_vad):
                    segments, _ = model.transcribe(audio, language="zh", beam_size=beam_size,
                                                   vad_filter=use_vad, condition_on_previous_text=False)
                    return list(segments)  # Errors may be raised lazily by the generator.
                try:
                    segments = recognize(vad_enabled)
                except Exception:
                    if not vad_enabled:
                        raise
                    print("Recognition with VAD failed; retrying without VAD:", flush=True)
                    traceback.print_exc()
                    segments = recognize(False)
                    vad_enabled = False
                    print("Compatibility fallback enabled (VAD off).", flush=True)
                output = []
                for segment in segments:
                    text = segment.text.strip()
                    if text and 0 <= segment.start <= duration:
                        text = re.sub(r"1[3-9]\d{9}", "[手机号]", text)
                        text = re.sub(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}", "[邮箱]", text, flags=re.I)
                        output.append({"start": float(segment.start), "end": min(duration, float(segment.end)), "text": text})
                self.reply(200, {"segments": output, "processing_seconds": round(time.monotonic() - started, 2), "signal": signal})
            except Exception as err:
                print("Recognition failed:", type(err).__name__, str(err), flush=True)
                traceback.print_exc()
                self.reply(500, {"error": "recognition failed", "error_type": type(err).__name__})
            finally:
                lock.release()

    return ThreadingHTTPServer(("127.0.0.1", port), Handler)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", choices=["tiny", "base", "small", "medium", "sensevoice"], default="base")
    parser.add_argument("--beam", type=int, choices=range(1, 6), default=None)
    parser.add_argument("--language", choices=["zh", "yue", "auto"], default="zh")
    args = parser.parse_args()
    beam = args.beam or (5 if args.model == "medium" else 3 if args.model == "small" else 1)
    chunk = 10 if args.model in ("small", "medium") else 6
    print("LiveOps backend 0.5.0 (ASR + optional local AI analysis)", flush=True)
    if args.model == "sensevoice":
        from sensevoice_engine import SenseVoiceAdapter
        chunk = 10
        model_name = "SenseVoice-" + args.language
        print(f"Model: {model_name}; audio chunk: {chunk}s", flush=True)
        model = SenseVoiceAdapter.load(args.language)
    else:
        from faster_whisper import WhisperModel
        model_name = args.model
        print("Loading Whisper model. First run downloads model files; please wait.", flush=True)
        print(f"Model: {args.model}; beam: {beam}; audio chunk: {chunk}s", flush=True)
        model = WhisperModel(args.model, device="cpu", compute_type="int8", cpu_threads=min(4, os.cpu_count() or 2))
    token = secrets.token_urlsafe(18)
    server = create_server(model, token, model_name=model_name, beam_size=beam, chunk_seconds=chunk)
    print("\nREADY: Local ASR at http://127.0.0.1:8765", flush=True)
    print("Connection code / copy into LiveOps:", token, flush=True)
    print("Keep this window open. Ctrl+C to stop.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__ == "__main__":
    main()
