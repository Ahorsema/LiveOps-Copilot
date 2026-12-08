'use strict';
let strategyAnalysis=null,experimentResult=null,experimentExample=false;
const snapshotKey='liveopsStrategySnapshotsV1';
let snapshots={a:null,b:null};
try{const saved=JSON.parse(localStorage.getItem(snapshotKey)||'null');if(saved&&typeof saved==='object')snapshots=saved;}catch{}
const pct=v=>v===null?'—':(v*100).toFixed(1)+'%';
const pp=v=>v===null?'—':(v>0?'+':'')+(v*100).toFixed(1)+' pp';
const numeric=(v,n=2)=>v===null?'—':Number(v).toFixed(n);
const delta=(v,n=2)=>v===null?'—':(v>0?'+':'')+Number(v).toFixed(n);
const fields=['impressions','clicks','orders','spend','gmv'];
const names={ctr:'商品点击率 CTR',cvr:'点击后 CVR',cpa:'获客成本 CPA（元/单）',roas:'广告回报 ROAS（倍）',orders:'归因订单数'};
function resetExperiment(){experimentExample=false;experimentResult=null;for(const group of ['a','b'])for(const k of fields)$(group+'-'+k).value='';$('experiment-hypothesis').value='';drawExperiment();}
function renderStrategy(s,c){
 const profile=$('strategy-profile').value==='travel'?'travel':'general',window=Number($('strategy-window').value)||60;
 const coverageStart=mode==='live'&&liveState?.total>c.length&&c.length?c[0].second:null;
 const a=LiveOpsStrategy.analyze(s,c,current,window,profile,marked,coverageStart);strategyAnalysis=a;
 $('strategy-summary').innerHTML=[
 ['评论样本',a.comments,'条 · '+Math.round(a.end-a.start)+'秒'],
 ['疑问评论',a.questions,pct(a.questionRate)+' 样本占比'],
 ['购买意向线索',a.intents,'条 · 不等于订单'],
 ['疑问占比变化',pp(a.previousRate===null||a.questionRate===null?null:a.questionRate-a.previousRate),a.coverageLimited?'早期样本已超过保留上限':'与前一等长窗口相比']
 ].map(([k,v,d])=>'<div><span class="muted small">'+k+'</span><strong>'+v+'</strong><span class="muted small">'+d+'</span></div>').join('');
 $('strategy-evidence').innerHTML=a.topics.length?a.topics.slice(0,3).map((t,i)=>'<article class="evidence-card"><div class="card-head wrap"><h3>优先级 '+(i+1)+' · '+escapeHtml(t.name)+'</h3><span class="pill Pending">'+t.count+' 条疑问 / '+t.pending+' 待确认</span></div><div class="evidence-line"><span class="muted small">用户证据 '+time(t.evidence.second)+'</span><p>'+escapeHtml(t.evidence.text)+'</p></div><div class="evidence-line"><span class="muted small">关联话术（之前45秒内同类关键词）'+(t.speech?' '+time(t.speech.second):'')+'</span><p>'+ (t.speech?escapeHtml(t.speech.text):'未捕获匹配话术，需人工复核；不代表主播未讲解。')+'</p></div><p><strong>运营动作：</strong>'+escapeHtml(t.action)+'</p><p><strong>参考话术：</strong>'+escapeHtml(t.script)+'</p><p><strong>验证指标：</strong>'+escapeHtml(t.metric)+'；观察下一等长窗口，占比当前 '+pct(t.rate)+(t.previousRate!==null?' / 前窗 '+pct(t.previousRate):'')+'。</p></article>').join(''):'<div class="empty">观察窗口内尚无可识别的疑问。等待评论，或完整回放示例查看策略。</div>';
}
function experimentCharts(comparison){
 const metrics=comparison.filter(r=>['ctr','cvr','cpa','roas'].includes(r.key));
 return '<div class="experiment-charts">'+metrics.map(r=>{
  const percent=['ctr','cvr'].includes(r.key),max=Math.max(r.a??0,r.b??0,percent?1:0.0001);
  const row=(v,group)=>'<div class="metric-bar-row '+group.toLowerCase()+'"><span>'+group+'</span><div class="metric-track"><span style="width:'+(v===null?0:Math.max(0,v/max*100))+'%"></span></div><strong>'+(percent?pct(v):numeric(v))+'</strong></div>';
  return '<div class="metric-chart"><h4>'+names[r.key]+'</h4>'+row(r.a,'A')+row(r.b,'B')+'</div>';
 }).join('')+'</div>';
}
function drawExperiment(){
 if(!experimentResult){$('experiment-result').innerHTML='';return;}
 const {comparison,example}=experimentResult;
 $('experiment-result').innerHTML='<div class="notice" style="margin-top:12px">'+(example?'模拟示例结果（不是实际直播数据）':'手工录入/假设数据结果（未连接平台）')+'</div>'+experimentCharts(comparison)+'<div class="table-overflow"><table class="strategy-table"><thead><tr><th>指标</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>'+comparison.map(r=>{const p=['ctr','cvr'].includes(r.key);const n=r.key==='orders'?0:2;return '<tr><td>'+names[r.key]+'</td><td>'+(p?pct(r.a):numeric(r.a,n))+'</td><td>'+(p?pct(r.b):numeric(r.b,n))+'</td><td>'+(p?pp(r.delta):delta(r.delta,n))+'</td></tr>'}).join('')+'</tbody></table></div>';
}
function calculateExperiment(){
 try{
  const inputs=group=>Object.fromEntries(fields.map(k=>[k,$(group+'-'+k).value]));
  const a=LiveOpsStrategy.metrics(inputs('a')),b=LiveOpsStrategy.metrics(inputs('b'));
  experimentResult={a,b,comparison:LiveOpsStrategy.compare(a,b),example:experimentExample,hypothesis:$('experiment-hypothesis').value.trim()};drawExperiment();
 }catch(e){experimentResult=null;$('experiment-result').innerHTML='<div class="notice" role="alert">'+escapeHtml(e.message)+'</div>';}
}
function storeSnapshots(){try{localStorage.setItem(snapshotKey,JSON.stringify(snapshots))}catch{}}
function saveSnapshot(slot){
 if(!strategyAnalysis?.comments){$('snap-result').innerHTML='<p class="muted">当前窗口没有评论样本，无法保存。</p>';return;}
 snapshots[slot]=LiveOpsStrategy.snapshot(strategyAnalysis,$('snap-label').value||('场次 '+slot.toUpperCase()),sourceMode());storeSnapshots();renderSnapshots();
}
function renderSnapshots(){
 const {a,b}=snapshots;
 if(!a&&!b){$('snap-result').innerHTML='<p class="muted">暂无快照。观察一段直播后点击保存为场次 A。</p>';return;}
 const modeName=m=>m==='demo'?'模拟':m==='live'?'真实网页':'资料回放';
 const label=x=>x?escapeHtml(x.label)+' · '+modeName(x.mode)+' · '+(x.profile==='travel'?'旅游':'通用')+' · '+Math.round(x.observed)+'秒':'未保存';
 let rows=[['采集评论',a?.comments??'—',b?.comments??'—'],['疑问评论占比',a?pct(a.comments?a.questions/a.comments:null):'—',b?pct(b.comments?b.questions/b.comments:null):'—'],['购买意向线索占比',a?pct(a.comments?a.intents/a.comments:null):'—',b?pct(b.comments?b.intents/b.comments:null):'—'],['采集字幕段数',a?.speechCount??'—',b?.speechCount??'—'],['话术关键词主题（前三）',a?.speechTopics?.slice(0,3).map(t=>t.name+' '+t.count).join(' / ')||'—',b?.speechTopics?.slice(0,3).map(t=>t.name+' '+t.count).join(' / ')||'—']];
 if(a&&b&&a.profile===b.profile)for(const def of LiveOpsStrategy.catalog(a.profile))rows.push([def.name+'占比',pct(a.topics.find(t=>t.id===def.id)?.rate??0),pct(b.topics.find(t=>t.id===def.id)?.rate??0)]);
 const warning=(a?.coverageLimited||b?.coverageLimited)?'至少一个快照的早期评论已超出保留上限，样本不完整，不宜比较变化。':a&&b&&(a.mode!==b.mode||a.profile!==b.profile||a.window!==b.window||a.observed!==b.observed)?'两份快照来源、模板或观察时长不完全一致，不能直接做效果归因。':'仅作采集样本的描述性对照，不代表完整直播表现、成交或因果；一段字幕可命中多个关键词主题。';
 $('snap-result').innerHTML='<div class="table-overflow"><table class="strategy-table"><thead><tr><th>观察指标</th><th>A · '+label(a)+'</th><th>B · '+label(b)+'</th></tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+escapeHtml(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="muted small">'+warning+'</p>';
}
function strategyReport(){
 const a=strategyAnalysis;if(!a)return [];
 const out=['','【策略沙盘】','观察窗口：'+time(a.start)+'—'+time(a.end)+'，采集评论 '+a.comments+' 条；疑问 '+a.questions+' 条（'+pct(a.questionRate)+'）；购买意向关键词 '+a.intents+' 条。'];
 for(const t of a.topics.slice(0,3)){out.push(t.name+'：'+t.count+' 条，待确认 '+t.pending+' 条','用户证据 '+time(t.evidence.second)+' '+t.evidence.text,'关联话术：'+(t.speech?time(t.speech.second)+' '+t.speech.text:'未捕获匹配内容'),'建议：'+t.action,'参考话术：'+t.script,'验证：'+t.metric);}
 out.push('匹配基于时间与关键词；非因果推断。');if(a.coverageLimited)out.push('部分早期评论已超出保留上限，窗口样本不完整，暂停窗口变化推断。');
 if(experimentResult){out.push('','【A/B 指标对比】'+(experimentResult.example?'模拟案例':'手工录入/假设数据'),'实验假设：'+experimentResult.hypothesis);for(const r of experimentResult.comparison){const p=['ctr','cvr'].includes(r.key);out.push(names[r.key]+'：A '+(p?pct(r.a):numeric(r.a))+' / B '+(p?pct(r.b):numeric(r.b))+' / 变化 '+(p?pp(r.delta):delta(r.delta)));}}
 if(snapshots.a||snapshots.b){out.push('','【独立场次观察快照（可跨场次，不计入当前数据）】');for(const [slot,x] of Object.entries(snapshots)){if(!x)continue;out.push(slot.toUpperCase()+'：'+x.label+' / '+x.mode+' / '+x.profile+' / '+Math.round(x.observed)+'秒 / 评论 '+x.comments+' / 疑问 '+x.questions,'话术主题：'+(x.speechTopics||[]).map(t=>t.name+' '+t.count+'段').join('；'),'需求主题：'+x.topics.map(t=>t.name+' '+t.count+'条').join('；'));}}
 return out;
}
function initStrategy(){
 $('strategy-window').onchange=render;$('strategy-profile').onchange=()=>{refreshFilter();render()};
 $('experiment-calc').onclick=calculateExperiment;
 $('experiment-example').onclick=()=>{experimentExample=true;const a=[10000,1200,60,600,3000],b=[10000,1500,90,750,4500];fields.forEach((k,i)=>{$('a-'+k).value=String(a[i]);$('b-'+k).value=String(b[i])});$('experiment-hypothesis').value='模拟：优化商品卖点说明后的指标对比';calculateExperiment()};
 $('experiment-clear').onclick=resetExperiment;
 for(const group of ['a','b'])for(const k of fields)$(group+'-'+k).oninput=()=>{experimentResult=null;drawExperiment()};
 $('experiment-hypothesis').oninput=()=>{experimentResult=null;drawExperiment()};
 $('snap-a').onclick=()=>saveSnapshot('a');$('snap-b').onclick=()=>saveSnapshot('b');
 $('snap-clear').onclick=()=>{snapshots={a:null,b:null};storeSnapshots();renderSnapshots()};renderSnapshots();
}
