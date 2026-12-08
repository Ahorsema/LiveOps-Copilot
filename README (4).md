# LiveOps Copilot Pro

**1.1.0 · 直播运营策略工作台**

将直播评论和主播话术放到同一条时间轴上，从重复出现的用户问题中提炼运营动作，再用同口径指标验证。面向直播运营、电商运营和投放复盘。

## 快速体验

解压后，用 Edge 或 Chrome 打开 [docs/index.html](docs/index.html)。静态演示无需账号、安装或联网。按照页面导览查看评论和话术、制定策略、模拟实验并导出复盘。

在「旗舰案例 · 桂林阳朔」中，可以从经营漏斗和流量拆分切入，追查五项诊断假设的评论与话术证据，并查看 A/B 组合实验及行动计划。[CASE 001 数据与分析报告](docs/CASE001-资料/README-CASE001.md)

## 功能

| 功能 | 使用方式 |
| --- | --- |
| 评论采集与语音转写 | Edge 扩展采集所选区域的可见评论。本地语音服务转写用户授权共享的标签页音频。 |
| 需求洞察与策略沙盘 | 按观察窗口对评论分类，查找相关话术，标记待核实问题并记录建议。 |
| A/B 验证与场次对比 | 手工录入曝光、点击、订单、消耗和 GMV，计算 CTR、CVR、CPA、ROAS。 |
| AI 辅助分析 | 手动生成提示词并导入带证据编号的 JSON，或连接本机 Ollama。 |
| 历史场次与报告 | 本地保存、回放、删除场次，并导出文本复盘报告。 |

内置案例和实验数值均为模拟数据。直播扩展的观察范围限于所选区域的可见评论及授权音频。交易和投放指标需手工提供，机器转写与 AI 结论需人工复核。

## Windows 安装

### 1. 在 Edge 加载扩展

1. 解压仓库 ZIP 或 Edge 安装 ZIP，找到包含 `manifest.json` 的 `live-extension` 文件夹。
2. 在 Edge 地址栏打开 `edge://extensions/`，开启「开发人员模式」，点击「加载解压缩扩展」并选择该文件夹。
3. 打开有权监控的直播页。在扩展弹窗选择「开始 · 选择评论区域」，点击评论正文，再从弹窗打开监控工作台。

安装方式见 [Microsoft Edge 扩展侧载文档](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading)。

### 2. 启动本地语音转写

1. 安装 64 位 Python 3.12，然后双击 `live-extension/start-asr-chinese.cmd`。首次启动需要联网安装依赖和下载 SenseVoice 模型。粤语场次可使用 `start-asr-cantonese.cmd`。
2. 等待命令窗口显示 `READY`，将本次生成的连接码粘贴到监控台。
3. 点击「开始声音转写」，选择正在监控的直播标签页，并勾选共享标签页音频。

ASR 监听本机 `127.0.0.1:8765`。查看 [完整使用说明](使用说明.txt)、[扩展说明](live-extension/README.md)及 [实测验收清单](审查与实测清单.md)。

### 3. 运行可选 AI 分析

可在工作台生成提示词，经脱敏后自行提交给外部模型，然后导入返回的 JSON。使用本地模式时，启动语音服务并安装 Windows 版 Ollama，运行 `start-ai.cmd` 下载所选 Qwen3 模型，再回到工作台选择同一模型。此版本的实际 Ollama 模型推理仍待实测。[Ollama Windows 安装页](https://ollama.com/download/windows)

## 项目结构

```text
docs/
  index.html            可直接打开的静态演示
  CASE001-资料/         模拟数据、证据摘录、分析报告
live-extension/         Edge MV3 扩展、Python 本地服务与回归测试
build-demo.py           从扩展源码生成静态演示
test-demo.cjs           静态演示流程测试
```

静态演示可在 GitHub Pages 通过分支的 `/docs` 目录发布。[GitHub Pages 发布源文档](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 构建与测试

在仓库根目录运行以下命令。Python 测试需要 NumPy 和本机回环访问。JavaScript 测试使用 Node.js，模型接口使用模拟响应。

```powershell
python build-demo.py
node test-demo.cjs
Push-Location live-extension
node tests/test_js.cjs
node tests/test_strategy.cjs
node tests/test_case_study.cjs
python -m unittest discover -s tests -v
Pop-Location
```

[版本更新记录](CHANGELOG-PRO-1.1.0.md) · [设计说明](DESIGN.md) · [运营复盘模板](项目复盘案例.md)

## 许可与鸣谢

界面外壳改编自 MIT 许可的 Ledger / Admin Dashboard。上游版权及许可保留于 [LICENSE](LICENSE)。原始项目包中的 MIT 文本署名为上游作者，项目新增代码及演示资料的授权范围以权利人声明为准。运行时依赖、模型许可及参考项目见 [第三方声明](THIRD-PARTY-NOTICES.md)。
