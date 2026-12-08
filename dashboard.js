'use strict';
const $=id=>document.getElementById(id);
const sampleSpeech=[
 [0,'今天给大家介绍内蒙古品质亲子游，主要是草原风景和当地体验。'],
 [12,'我们的基础套餐是4999元，五天四晚，两大两小，具体适用条款以商品详情为准。'],
 [28,'喜欢乌兰察布路线的朋友，可以选择定制服务，客服会进一步确认路线和报价。'],
 [46,'想升级酒店的朋友请咨询客服，房型和差价需要根据日期确认。'],
 [63,'现在再讲一下草原体验，大家可以看看行程图，具体景点按实际行程确定。'],
 [82,'一号链接是基础套餐，三号链接为定制意向金，请确认后续服务及尾款规则。'],
 [99,'退款、取消和改期请查看订单详情，不确定的地方先咨询客服。'],
 [115,'今天的问题我们已经记录下来，后续会整理成统一答疑。']
];
const sampleComments=[
 [7,'暑假出发需要加价吗？'],[10,'小孩子多大算儿童？'],[15,'两大两小可以带两个大孩子吗？'],[21,'去乌兰察布的路线有没有？'],[24,'能不能定制六天行程？'],[31,'这个价格包括车费吗？'],[36,'能安排酒店升级吗？'],[39,'两个孩子需要占床吗？'],[42,'价格还会有优惠吗？'],[49,'酒店游泳池开放吗？'],[53,'一个人要多少钱？'],[57,'小孩满12岁怎么算？'],[60,'可以改期吗？'],[67,'有乌兰察布和草原一起的路线吗？'],[72,'定制路线在哪里下单？'],[76,'999元是全款吗？'],[88,'定制意向金怎么退？'],[91,'订单核销流程是什么？'],[100,'退款多久到账？'],[110,'现在还能下单吗？']
];
let transcript=[],comments=[],current=0,duration=120,timer=null,source='',marked=new Set(),mode='demo';
const time=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sourceMode(){return mode==='history'?(historyOriginalMode||'history'):mode;}
function activeProfile(){return $('strategy-profile').value==='travel'?'travel':'general'}
function classify(text){const id=LiveOpsStrategy.topic(text,activeProfile());return LiveOpsStrategy.catalog(activeProfile()).find(t=>t.id===id)?.name||'其他待确认问题'}
function isQuestion(text){return LiveOpsStrategy.question(text)}
function refreshFilter(){const f=$('filter');f.innerHTML='<option value="">全部分类</option>';f.value='';for(const t of LiveOpsStrategy.catalog(activeProfile()))f.add(new Option(t.name,t.name));}
function questionState(c){return marked.has(c.id)?'reviewed':'pending'}
function counts(rows){const m=new Map();for(const c of rows){const cat=classify(c.text);m.set(cat,(m.get(cat)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'))}
function load(s,c,name,kind){selectedArchiveId=null;historyOriginalMode=null;resetSessionForm();resetAI();resetExperiment();if(kind!=='live'){asr.stop();$('asr-panel').hidden=true;stopLivePoll();$('timeline').hidden=false;$('speech-mode').textContent='话术回放';}pause();transcript=s.slice().sort((a,b)=>a.second-b.second);comments=c.slice().sort((a,b)=>a.second-b.second).map((x,i)=>({...x,id:i}));duration=Math.max(1,...transcript.map(x=>x.second),...comments.map(x=>x.second));current=0;source=name;mode=kind;if(kind==='demo')$('strategy-profile').value='travel';refreshFilter();marked=new Set();$('notes').value='';$('seek').max=duration;$('mode').textContent=mode==='demo'?'演示回放':'资料回放';$('notice').textContent=mode==='demo'?'模拟案例：旅游电商直播。所有弹幕、话术及时间均为虚构，不连接抖音。':'本地资料回放：'+source+' · 非实时直播连接，未执行自动语音识别。';$('error').hidden=true;render()}
function demo(){load(sampleSpeech.map(([second,text])=>({second,text})),sampleComments.map(([second,text])=>({second,text})),'内置模拟旅游直播案例','demo')}
function pause(){clearInterval(timer);timer=null;$('play').textContent='▶ 播放'}
function play(){if(timer){pause();return}if(current>=duration){current=0;resetAI();}$('play').textContent='Ⅱ 暂停';timer=setInterval(()=>{current=Math.min(duration,current+Number($('speed').value));render();if(current===duration)pause()},1000);render()}
function visible(){return {s:transcript.filter(x=>x.second<=current),c:comments.filter(x=>x.second<=current)}}
const kpiPaths=['<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>','<path d="M4 5h16v12H9l-5 4V5Z"/>','<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'];
function drawDemand(topics){
 const total=topics.reduce((n,t)=>n+t[1],0);
 if(!total){$('demand-chart').innerHTML='';return;}
 let cursor=0;
 const parts=topics.map(([name,n],i)=>{
  const start=cursor;cursor+=n/total*100;
  return {name,n,color:'var(--chart-'+(i%9+1)+')',start,end:cursor};
 });
 const gradient=parts.map(x=>x.color+' '+x.start+'% '+x.end+'%').join(',');
 $('demand-chart').innerHTML='<div class="demand-overview"><div class="donut" role="img" aria-label="疑问类别分布：'+escapeHtml(parts.map(x=>x.name+' '+x.n+'条').join('，'))+'" style="background:conic-gradient('+gradient+')"><div class="donut-center"><strong>'+total+'</strong><span>疑问样本</span></div></div><div class="demand-legend">'+parts.map(x=>'<div class="legend-entry"><i class="legend-dot" style="background:'+x.color+'"></i><span>'+escapeHtml(x.name)+'</span><span>'+x.n+' · '+(x.n/total*100).toFixed(0)+'%</span></div>').join('')+'</div></div>';
}
function feedState(id){const e=$(id);return {top:e.scrollTop||0,follow:!e.scrollHeight||e.scrollHeight-e.clientHeight-e.scrollTop<32};}
function restoreFeed(id,state){const e=$(id);e.scrollTop=state.follow?e.scrollHeight:state.top;}
function render(){const scrollSpeech=feedState('speech'),scrollMessages=feedState('messages');const {s,c}=visible(),questions=c.filter(x=>isQuestion(x.text)),pending=questions.filter(x=>questionState(x)==='pending'),topics=counts(questions);$('seek').value=current;$('clock').textContent=time(current);$('duration').textContent=time(duration);
$('kpis').innerHTML=[[mode==='live'?'已转写话术':'已回放话术',s.length,'条字幕'],[mode==='live'?'已采集评论':'已回放评论',c.length,'条互动'],['识别到的问题',questions.length,'关键词规则'],['待人工确认',pending.length,'已确认 '+(questions.length-pending.length)+' 条']] .map(([a,b,d],i)=>'<div class="kpi"><span class="label">'+a+'<span class="kpi-glyph"><svg viewBox="0 0 24 24" aria-hidden="true">'+kpiPaths[i]+'</svg></span></span><span class="value">'+b+'</span><span class="muted">'+d+'</span></div>').join('');
$('speech').innerHTML=s.length?s.map((x,i)=>'<div class="event '+(i===s.length-1?'latest':'')+'"><time>'+time(x.second)+'</time><p>'+escapeHtml(x.text)+'</p></div>').join('') : '<div class="empty">'+(mode==='live'?'暂无直播语音转写。可在上方启动本地语音服务并共享直播标签页。':'按下播放开始回放')+'</div>';
const filter=$('filter').value,shown=c.filter(x=>!filter||classify(x.text)===filter);$('messages').innerHTML=shown.length?shown.map(x=>'<div class="event"><time>'+time(x.second)+'</time><div><span class="event-tag">'+escapeHtml(classify(x.text))+'</span><p>'+escapeHtml(x.text)+'</p>'+(isQuestion(x.text)?'<button class="'+(marked.has(x.id)?'done':'')+'" data-mark="'+x.id+'">'+(marked.has(x.id)?'✓ 已人工确认（点击撤销）':'标记已人工确认')+'</button>':'')+'</div></div>').join(''):'<div class="empty">暂无符合条件的评论</div>';
restoreFeed('speech',scrollSpeech);restoreFeed('messages',scrollMessages);
$('topics').innerHTML=topics.length?topics.map(([k,v])=>'<li><div class="row"><span>'+escapeHtml(k)+'</span><span>'+v+' 条</span></div><div class="track"><div class="fill" style="width:'+v/topics[0][1]*100+'%"></div></div></li>').join(''):'<li class="muted">暂无可分类问题</li>';
drawDemand(topics);
const priority=counts(pending).slice(0,3);$('actions').innerHTML=priority.length?priority.map(([k,v])=>'<div class="action"><strong>'+escapeHtml(k)+' · '+v+' 条待确认</strong>'+escapeHtml(LiveOpsStrategy.catalog(activeProfile()).find(x=>x.name===k)?.action||'请人工检查用户诉求，将可复用问题沉淀为FAQ。')+'</div>').join(''):'<div class="muted">暂无待人工确认问题。</div>';
$('report').innerHTML='<div class="report-line">已分析 '+s.length+' 条话术和 '+c.length+' 条评论。识别到 '+questions.length+' 条疑似提问，'+pending.length+' 条仍需人工确认。</div>'+ (topics.length?'<div class="action"><strong>高频关注：'+escapeHtml(topics[0][0])+'</strong>优先检查相关答疑是否完整，并在下一场复用经确认的口径。</div>':'')+'<p class="muted small">“已确认”仅代表运营人员手动标记，不证明主播已回答或问题已解决。分类和建议为本地规则生成。</p>';
renderStrategy(s,c);renderTrend(c);
}
function seconds(v){const m=/^(\d{1,2}):(\d{2}):(\d{2})(?:[,.](\d{1,3}))?$/.exec(v.trim());if(!m||+m[2]>=60||+m[3]>=60)throw Error('时间格式错误：'+v);return +m[1]*3600+ +m[2]*60+ +m[3]+(m[4]?Number('0.'+m[4]):0)}
function parseSrt(raw){const blocks=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n\s*\r?\n/),out=[];for(const b of blocks){const lines=b.split(/\r?\n/);const i=lines.findIndex(x=>x.includes('-->'));if(i<0)throw Error('字幕格式无效，请使用 SRT');const second=seconds(lines[i].split('-->')[0]);const text=lines.slice(i+1).join(' ').trim();if(text)out.push({second,text})}if(!out.length)throw Error('字幕为空');return out}
function parseComments(raw,anchor){const out=[];for(const [i,line] of raw.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){if(!line.trim())continue;let x;try{x=JSON.parse(line)}catch{throw Error('评论第 '+(i+1)+' 行不是有效 JSON')};if(x.type&&x.type!=='chat')continue;if(typeof x.text!=='string'||!x.text.trim())throw Error('评论第 '+(i+1)+' 行缺少 text');let second;if(typeof x.second==='number')second=x.second;else if(typeof x.time==='string'){if(!anchor)throw Error('请填写评论时钟起点');second=seconds(x.time)-seconds(anchor);if(second<0)second+=86400}else throw Error('评论缺少 second 或 time');if(!Number.isFinite(second)||second<0||second>86400)throw Error('评论时间无效');out.push({second,text:x.text.replace(/^【弹幕】\s*[^:：]{1,100}[:：]\s*/,'').trim()})}if(!out.length)throw Error('没有有效评论');return out}
function download(name,body,mime='text/plain'){const url=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('sample').onclick=()=>{download('demo-comments.jsonl',sampleComments.map(([second,text])=>JSON.stringify({second,text})).join('\n'));const stamp=s=>'00:'+time(s).replace(/^00:/,'00:')+',000';download('demo-transcript.srt',sampleSpeech.map(([s,t],i)=>(i+1)+'\n'+stamp(s)+' --> '+stamp(s+3)+'\n'+t).join('\n\n'))};
$('import').onclick=async()=>{try{const sf=$('srt').files[0],cf=$('jsonl').files[0];if(!sf||!cf)throw Error('请选择字幕和评论文件');const s=parseSrt(await sf.text()),c=parseComments(await cf.text(),$('start-clock').value.trim());load(s,c,sf.name+' / '+cf.name,'import')}catch(e){$('error').textContent=e.message;$('error').hidden=false}};
$('play').onclick=play;$('restart').onclick=()=>{pause();current=0;resetAI();render()};$('end').onclick=()=>{pause();current=duration;render()};$('seek').oninput=e=>{current=Number(e.target.value);if(aiSnapshot&&current<aiSnapshot.end)resetAI();render()};$('demo').onclick=demo;$('filter').onchange=render;
refreshFilter();
$('messages').onclick=e=>{const b=e.target.closest('[data-mark]');if(!b)return;const id=Number(b.dataset.mark);if(marked.has(id))marked.delete(id);else marked.add(id);render()};
function buildReport(){
 const {s,c}=visible(),q=c.filter(x=>isQuestion(x.text)),p=q.filter(x=>!marked.has(x.id));
 const stats=mode==='live'&&liveState?['本场累计收到：评论 '+liveState.total+' 条 / 字幕 '+(liveState.speechTotal||0)+' 段；当前报告只含仍在保留范围的样本。']:[];
 return LiveOpsHistory.clean(['LiveOps Copilot Pro · 直播复盘','生成时间：'+new Date().toLocaleString('zh-CN'),'场次：'+($('session-name').value.trim()||'未命名'),'来源：'+source,'模式：'+(sourceMode()==='demo'?'模拟数据（模拟案例）':sourceLabel(sourceMode())),'观察截止：'+time(current),'行业模板：'+(activeProfile()==='travel'?'旅游电商':'通用电商'),...stats,'保留样本：话术 '+s.length+' 条，评论 '+c.length+' 条，疑似提问 '+q.length+' 条','待人工确认：'+p.length+' 条','问题类别：',...counts(q).map(([k,v])=>k+'：'+v),'','待确认事项：',...p.map(x=>time(x.second)+' '+x.text),'','评论样本（已确认仅为人工标记）：',...c.map(x=>time(x.second)+' ['+(marked.has(x.id)?'已确认':isQuestion(x.text)?'待确认':'互动')+'] '+x.text),'','主播话术（机器转写，可能有误）：',...s.map(x=>time(x.second)+' '+x.text),...strategyReport(),...aiReport(),'','运营备注：',$('notes').value,'','说明：分类基于关键词规则；不代表问题已解决或因果关系。常见手机号、邮箱已遮盖，分享之前请人工检查其他敏感信息。'].join('\n'));
}
$('export').onclick=()=>download('LiveOps-复盘报告.txt',buildReport());
$('theme-btn').onclick=()=>{const html=document.documentElement;html.dataset.theme=html.dataset.theme==='dark'?'light':'dark'};
$('menu-btn').onclick=()=>{$('sidebar').classList.toggle('open');$('scrim').classList.toggle('show')};$('scrim').onclick=()=>{$('sidebar').classList.remove('open');$('scrim').classList.remove('show')};const pageNames={'workspace':'直播监控台','insights':'用户需求洞察','strategy-panel':'策略沙盘','ai-panel':'AI 深度分析','case-study':'旗舰案例 · 桂林阳朔','compare-panel':'场次对比','history-panel':'历史场次','report-panel':'复盘报告','about':'项目说明'};
function showPage(key){
 if(!pageNames[key])key='workspace';
 document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('view-active',x.dataset.view===key));
 document.querySelectorAll('.nav a').forEach(x=>{const chosen=x.getAttribute('href')==='#'+key;x.classList.toggle('active',chosen);if(chosen)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
 $('page-title').textContent=pageNames[key];if(key==='history-panel')renderHistory();window.scrollTo?.(0,0);
}
document.querySelectorAll('.nav a').forEach(a=>a.onclick=e=>{e.preventDefault();showPage(a.getAttribute('href').slice(1));$('scrim').click()});
function resetSessionForm(){$('session-name').value='';$('session-status').textContent='主动保存后才会进入历史场次；清空不会删除已保存记录。';}
function renderTrend(c){
 if(!c.length){$('trend-grid').innerHTML='<div class="muted small">暂无评论样本。</div>';return;}
 const end=Math.floor(current/30)*30, start=Math.max(0,end-150), bins=[];
 for(let a=start;a<=end;a+=30)bins.push({start:a,n:c.filter(x=>x.second>=a&&x.second<a+30).length});
 const peak=Math.max(1,...bins.map(x=>x.n));$('trend-grid').innerHTML=bins.map(({start:a,n})=>'<div class="trend-bin"><strong>'+n+' 条</strong><div class="trend-column"><span style="height:'+n/peak*100+'%"></span></div><span>'+time(a)+'–'+time(Math.min(a+30,current))+'</span></div>').join('');
}
function emptyLive(){
 resetAI();resetExperiment();asr.stop();selectedArchiveId=null;historyOriginalMode=null;liveId=null;liveState=null;lastTotal=-1;lastSpeech=-1;comments=[];transcript=[];marked=new Set();current=0;duration=1;$('notes').value='';resetSessionForm();
 $('asr-start').disabled=true;$('speech-mode').textContent='等待声音';$('mode').textContent='等待采集';$('notice').textContent='当前无监控记录。切回直播网页，点击扩展图标开始新场次。';$('error').hidden=true;render();
}
async function clearCurrent(){
 if(!confirm('确定清空当前记录？将停止当前工作台的实时语音和评论采集（若正在实时监控），已保存历史场次和独立对比快照不会删除。'))return;
 pause();
 try{
  if(mode==='live'&&globalThis.chrome?.runtime?.sendMessage){const r=await chrome.runtime.sendMessage({type:'clear',sessionId:liveId});if(!r?.ok)throw Error(r?.error||'清空失败');liveGeneration++;emptyLive();}
  else{load([],[],'空工作台','import');$('notice').textContent='当前记录已清空。可连接实时监控、导入资料或载入演示案例。';}
  $('session-status').textContent='当前记录已清空，已保存的历史不受影响。';
 }catch(e){$('session-status').textContent='清空失败：'+e.message;}
}
$('clear-session').onclick=clearCurrent;$('history-shortcut').onclick=()=>showPage('history-panel');

let liveTimer=null,liveId=null,lastTotal=-1,lastSpeech=-1,liveBusy=false,liveState=null,liveGeneration=0;
function stopLivePoll(){liveGeneration++;clearInterval(liveTimer);liveTimer=null;liveId=null;lastTotal=-1;lastSpeech=-1;liveState=null;}
async function refreshLive(){
 if(liveBusy)return;liveBusy=true;const generation=liveGeneration;
 try{
  const r=await chrome.runtime.sendMessage({type:'state'});
  if(mode!=='live'||generation!==liveGeneration)return;
  if(!r?.ok)throw Error(r?.error||'无法获取监控状态');
  if(!r.state){if(liveId||liveState||comments.length||transcript.length)emptyLive();$('notice').textContent='当前无监控记录。切回直播网页，点击扩展图标开始新场次。';$('asr-start').disabled=true;return;}
  const x=r.state;
  if(liveId!==x.id){resetAI();resetExperiment();asr.stop();liveId=x.id;selectedArchiveId=null;resetSessionForm();marked=new Set();$('notes').value='';comments=[];transcript=[];lastTotal=-1;lastSpeech=-1;}
  liveState=x;
  if(!x.active)asr.stop();
  $('asr-start').disabled=!x.active||asr.active;
  const liveClock=Math.max(1,Math.floor(((x.ended||Date.now())-x.started)/1000));
  if(lastTotal!==x.total||lastSpeech!==(x.speechTotal||0)){
    comments=x.events;transcript=x.speech||[];lastTotal=x.total;lastSpeech=x.speechTotal||0;
    duration=liveClock;current=Math.max(duration,...comments.map(y=>y.second),...transcript.map(y=>y.second));duration=current;marked=new Set([...marked].filter(id=>comments.some(x=>x.id===id)));render();
  }else if(current<liveClock){current=liveClock;duration=liveClock;$('clock').textContent=time(current);$('duration').textContent=time(duration);renderStrategy(transcript,comments);renderTrend(comments);}
  $('mode').textContent=x.active?(asr.active?'真实评论 + 语音':'真实评论监控'):'监控已结束';
  $('notice').textContent='真实网页 · '+x.status+' · 评论 '+x.total+' 条 / 语音 '+(x.speechTotal||0)+' 段（各保留最近500条）。评论可能漏采，转写可能有误。';
  $('error').hidden=true;
 }catch(e){if(generation===liveGeneration&&mode==='live'){$('error').textContent='连接失败：'+e.message;$('error').hidden=false;}}finally{liveBusy=false;}
}
function enterLive(){
 if(!globalThis.chrome?.runtime?.sendMessage){$('error').textContent='真实接入请在 Chrome/Edge 扩展工作台内打开。';$('error').hidden=false;return;}
 selectedArchiveId=null;historyOriginalMode=null;resetSessionForm();resetAI();resetExperiment();asr.stop();stopLivePoll();pause();if(mode!=='live'){$('strategy-profile').value='general';refreshFilter();}mode='live';source='用户选定的网页可见评论';transcript=[];comments=[];marked=new Set();current=0;duration=1;
 $('timeline').hidden=true;$('asr-panel').hidden=false;$('speech-mode').textContent='等待声音';$('mode').textContent='等待采集';$('notice').textContent='正在连接本地监控会话……';render();
 refreshLive();liveTimer=setInterval(refreshLive,1000);
}
let asrSample=null,asrSampleUrl=null;
function clearAudioPreview(){
 const player=$('asr-preview');
 player.pause?.();player.removeAttribute?.('src');player.load?.();player.hidden=true;
 if(asrSampleUrl){URL.revokeObjectURL(asrSampleUrl);asrSampleUrl=null;}
}
$('asr-listen').onclick=()=>{
 if(!asrSample)return;
 clearAudioPreview();
 asrSampleUrl=URL.createObjectURL(new Blob([asrSample],{type:'audio/wav'}));
 const player=$('asr-preview');player.src=asrSampleUrl;player.hidden=false;
 player.play().catch(()=>{});
};
const asr=new LiveAsr({
 onSample:wav=>{asrSample=wav;$('asr-listen').disabled=!wav;if(!wav)clearAudioPreview();},
 getSession:()=>liveState,
 token:()=>$('asr-token').value.trim(),
 status:(title,detail,busy)=>{
  $('asr-state').textContent=title;$('asr-detail').textContent=detail;
  $('speech-mode').textContent=title;$('asr-start').disabled=busy||!liveState?.active;
  $('asr-stop').disabled=!busy;
 },
 publish:async(sessionId,segments)=>{
  const r=await chrome.runtime.sendMessage({type:'speech',sessionId,segments});
  if(!r?.ok)throw Error(r?.error||'无法同步字幕');
  refreshLive();
 }
});
$('asr-start').onclick=()=>asr.start();
$('asr-stop').onclick=()=>asr.stop();
window.addEventListener('pagehide',()=>asr.stop());
$('connect-live').onclick=enterLive;
$('stop-live').onclick=async()=>{if(mode!=='live'||!liveId){$('session-status').textContent='请先连接当前实时监控，再停止该场次。';return;}try{const r=await chrome.runtime.sendMessage({type:'stop',sessionId:liveId});if(!r?.ok)throw Error(r?.error||'停止失败');asr.stop();refreshLive();}catch(e){$('session-status').textContent=e.message;}};
initStrategy();
initAI();
initHistory();
showPage('workspace');
demo();
if(globalThis.chrome?.runtime?.sendMessage)enterLive();
