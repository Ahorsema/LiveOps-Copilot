from pathlib import Path
import re
root=Path(__file__).resolve().parent
src=root/'live-extension' if (root/'live-extension').exists() else root.parent/'live-extension'
html=(src/'index.html').read_text(encoding='utf-8')
html=html.replace('<link rel="stylesheet" href="visual.css">','<style>'+ (src/'visual.css').read_text(encoding='utf-8')+'</style>')
html=html.replace('<title>LiveOps Copilot Pro｜直播运营工作台</title>','<title>LiveOps Copilot Pro｜直播运营策略沙盘 · 演示版</title><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; media-src blob:; base-uri \'none\'; form-action \'none\'">')
html=html.replace('</style>', '''
#connect-live,#stop-live,#asr-panel,#local-ai-controls,#local-ai-description{display:none!important}
.demo-guide{border:1px solid var(--line);border-radius:8px;padding:12px 16px;margin:0;background:var(--surface)}
.demo-guide strong{font-size:14px}.demo-guide p{margin:6px 0 12px;line-height:1.6}.demo-guide .filters{justify-content:flex-start}
.demo-label{display:inline-block;background:var(--primary-soft);color:var(--primary);font-size:11px;font-weight:700;padding:4px 8px;border-radius:20px;margin-left:6px}
</style>''')
html=html.replace('直播策略工作台</span>','模拟体验 · Pro</span>',1)
html=html.replace('让直播复盘从“看数据”变成“听懂用户”','让直播复盘从“看数据”变成“听懂用户”')
html=html.replace('将主播话术、用户评论和运营动作放在同一条时间轴上。','在同一条时间轴上查看主播话术、用户评论和运营动作。')
html=html.replace('<details class="import"><summary>导入自己的授权直播资料</summary>','''<div class="demo-guide"><strong>模拟案例 · 分析工作流</strong><p class="muted small">仅供快速体验。弹幕、字幕和 A/B 数字均为模拟数据；真实采集请使用完整版 Edge 扩展。</p><div class="filters"><button class="btn" id="demo-step-observe">① 观察直播</button><button class="btn btn-ghost" id="demo-step-strategy">② 查看策略</button><button class="btn btn-ghost" id="demo-step-test">③ 模拟实验</button><button class="btn btn-ghost" id="demo-step-report">④ 查看复盘</button><button class="btn btn-ghost" id="demo-step-case">⑤ 体验旗舰案例</button></div></div><details class="import"><summary>导入自己的授权直播资料（仅本地处理）</summary>''',1)
html=html.replace('<div class="strategy-labels"><label>观察窗口<select id="ai-window">','<div class="strategy-labels" id="local-ai-controls"><label>观察窗口<select id="ai-window">')
html=html.replace('<p class="muted small">本地模式需先安装 Ollama','<p class="muted small" id="local-ai-description">本地模式需先安装 Ollama')
html=html.replace('<div id="ai-result"></div>','<div class="notice">演示版不调用模型或本地服务。可生成提示词、导入你自行取得的 AI JSON，或查看固定的模拟分析示例。</div><button class="btn btn-ghost" id="ai-example" style="margin-top:12px">查看模拟分析示例</button><div id="ai-result"></div>')
# Keep the walkthrough visible on every independent page.
guide_start=html.index('<div class="demo-guide">')
guide_end=html.index('<details class="import">',guide_start)
walkthrough=html[guide_start:guide_end]
html=html[:guide_start]+html[guide_end:]
html=html.replace('<main class="content" id="content" tabindex="-1">','<main class="content" id="content" tabindex="-1">'+walkthrough,1)
html=html.replace('<h2>项目说明</h2>','''<h2>项目说明</h2><div class="notice">项目定位：用直播话术和评论形成可追溯的运营策略，而不是替代平台后台大屏。</div><p><strong>业务背景：</strong>实习期间发现旅游商品的套餐、额外收费、酒店设施和定制路线等信息难以在直播中一次讲清，容易形成重复询问与交付偏差。工具把原始问题、相关话术、运营动作和验证指标连起来。</p><p><strong>实现范围：</strong>完整版 Edge 扩展支持真实可见评论采集、用户授权的标签页音频及本地语音转写；此网页仅演示分析工作流，不接入真实直播、平台后台或外部模型。实际本地一键大模型推理尚未完成 Windows 实机验证。</p><p class="muted small">案例数据说明：内置 CASE 001 桂林阳朔案例用于展示分析方法，其经营指标、流量、评论和实验数据为构建的案例数据，并非真实商家实盘。</p>''')
html=html.replace('从真实互动找到问题，用话术证据制定策略，再用指标验证。','从互动样本找到问题，用话术证据制定策略，再用指标验证。')
# Inline source, but remove automatic extension entry and block localhost AI requests in demo explicitly.
script_names=re.findall(r'<script src="([^"]+)"></script>',html)
scripts=[]
for name in script_names:
    code=(src/name).read_text(encoding='utf-8')
    if name=='dashboard.js':
        code=code.replace("if(globalThis.chrome?.runtime?.sendMessage)enterLive();","")
        code=code.replace("$('connect-live').onclick=enterLive;","$('connect-live').onclick=()=>{};")
        code=code.replace("function demo(){load(sampleSpeech.map(([second,text])=>({second,text})),sampleComments.map(([second,text])=>({second,text})),'内置模拟旅游直播案例','demo')}","function demo(){load(sampleSpeech.map(([second,text])=>({second,text})),sampleComments.map(([second,text])=>({second,text})),'内置模拟旅游直播案例','demo');current=duration;render()}")
    if name=='ai-ui.js':
        code=code.replace("$('ai-run').onclick=runAI;","$('ai-run').onclick=()=>{$('ai-state').textContent='演示网页不接入本地模型';};")
    if name=='history.js':
        code=code.replace("crypto.randomUUID()","globalThis.crypto?.randomUUID?.()||('demo-'+Date.now()+'-'+Math.random().toString(36).slice(2))")
    scripts.append(code)
guide="""
function showDemoStep(page){demo();showPage(page)}
$('demo-step-observe').onclick=()=>showDemoStep('workspace');
$('demo-step-strategy').onclick=()=>{showDemoStep('strategy-panel');$('strategy-window').value='120';render()};
$('demo-step-test').onclick=()=>{showPage('strategy-panel');$('experiment-example').click();$('experiment').scrollIntoView({behavior:'smooth',block:'start'})};
$('demo-step-report').onclick=()=>{showPage('report-panel')};\n$('demo-step-case').onclick=()=>showPage('case-study');
$('ai-example').onclick=()=>{
 demo();$('ai-window').value='120';preparePrompt();
 if(!aiSnapshot)return;
 const c=aiSnapshot.records.find(r=>r.id.startsWith('C')&&r.text.includes('乌兰察布'));
 const s=aiSnapshot.records.find(r=>r.id.startsWith('S')&&r.text.includes('乌兰察布'));
 const hotel=aiSnapshot.records.find(r=>r.id.startsWith('C')&&r.text.includes('游泳池'));
 const fee=aiSnapshot.records.find(r=>r.id.startsWith('C')&&r.text.includes('加价'));
 const findings=[
 {title:'定制路线需求',observation:'样本中出现乌兰察布路线询问，提示有必要核实需求是否能被现有商品承接。',action:'与旅行社和主播核对定制服务边界，补充路线图与咨询流程。',metric:'行程类疑问占比、商品点击率（手工录入）',evidence_ids:[c?.id,s?.id].filter(Boolean)},
 {title:'住宿设施信息核验',observation:'样本出现游泳池开放问题，不能仅凭评论判断设施实际状态。',action:'向供应方确认开放状态，再更新商品内容和直播答疑口径。',metric:'住宿类疑问占比，后续人工记录相关售后反馈',evidence_ids:[hotel?.id].filter(Boolean)},
 {title:'额外收费解释',observation:'样本询问暑假加价，需要补充规则而非承诺固定价格。',action:'核实出行日期、人数及加价区间，制作主播答疑卡。',metric:'价格类疑问占比',evidence_ids:[fee?.id].filter(Boolean)}];
 const raw={summary:'这是人工编写的固定模拟分析示例，不是实时模型推理。依据模拟弹幕和字幕展示证据关联、策略建议与验证路径。',findings,next_test:'对调整前后等长观察窗口进行描述性比较；另行记录同口径曝光、点击和归因订单。',limitations:'虚构演示样本；无真实交易记录，不证明策略造成结果。'};
 aiResult={data:validAI(raw,aiSnapshot),engine:'人工编写 · 模拟分析示例'};
 $('ai-state').textContent='模拟分析示例 · 非实时推理';renderAI();
};
"""
# Browser history is independent of extension origin. All code stays local.
html=re.sub(r'(?:<script src="[^"]+"></script>)+',lambda _: '<script>\n'+'\n'.join(scripts)+'\n'+guide+'\n</script>',html)
(root/'docs'/'index.html').write_text(html, encoding='utf-8', newline='\n')
print('Demo built:',len(html),'characters')
