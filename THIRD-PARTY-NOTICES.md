# 第三方代码与运行时依赖

## 随包分发

- **Ledger / Admin Dashboard**。工作台 HTML 标明布局及 CSS 改编自该项目，原注释记录的提交为 `d081f4a`。上游仓库标注 MIT。原版权声明及许可文本保留于根目录与 `live-extension/` 下的 `LICENSE`，并随扩展 HTML 和独立演示 HTML 一并提供。[上游仓库](https://github.com/tigran-ohanyan/admin-dashboard)
- **DouyinLiveMonitor**。项目页面将其列为功能参考。上游仓库标注 MIT。本次归档中可见的直接引用为页面中的项目链接，未发现其 Python、签名脚本或 Protobuf 文件。[参考项目](https://github.com/eplayn/DouyinLiveMonitor)

扩展与演示页面使用原生 HTML、CSS、JavaScript 和系统字体。包内未包含第三方模型文件、Python 环境、浏览器或 Ollama 程序。

## 单独安装或下载

| 组件 | 使用范围 | 上游许可与来源 |
| --- | --- | --- |
| faster-whisper | ASR 推理运行时 | MIT。[源码仓库](https://github.com/SYSTRAN/faster-whisper) |
| Faster Whisper 转换权重 | Base、Small、Medium 等语音档位 | 下载仓库各自列明许可。[Base 模型卡](https://huggingface.co/Systran/faster-whisper-base) |
| NumPy | 音频数组处理 | BSD-3-Clause。预编译包可能包含其他组件许可。[上游许可证](https://github.com/numpy/numpy/blob/main/LICENSE.txt) |
| sherpa-onnx | SenseVoice 本地推理 | Apache-2.0。[源码仓库](https://github.com/k2-fsa/sherpa-onnx) |
| huggingface_hub | 模型文件下载 | Apache-2.0。[上游许可证](https://github.com/huggingface/huggingface_hub/blob/main/LICENSE) |
| SenseVoice INT8 ONNX | 中文与粤语转写 | 转换权重的 `LICENSE` 指向 FunASR 许可说明，官方 SenseVoiceSmall 模型卡另列模型许可。[转换包声明](https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/blob/main/LICENSE) · [官方模型卡](https://huggingface.co/FunAudioLLM/SenseVoiceSmall) |
| Ollama | 可选本地模型服务 | Ollama 源码采用 MIT。[上游许可证](https://github.com/ollama/ollama/blob/main/LICENSE) |
| Qwen3 | 可选本地分析模型 | 项目使用的 Ollama 模型标签列出 Apache-2.0。[1.7B](https://ollama.com/library/qwen3:1.7b) · [4B](https://ollama.com/library/qwen3:4b) |

运行时安装版本及其依赖由用户环境和上游分发渠道决定。二次打包依赖或权重时，应以实际分发版本附带的条款为准。
