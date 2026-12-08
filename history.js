'use strict';
// Explicitly saved local archives. Nothing is persisted without pressing Save.
const LiveOpsHistory=(()=>{
 const KEY='liveopsArchiveV1',MAX=8,MAX_CHARS=1800000;
 const clean=v=>String(v??'').replace(/1[3-9]\d{9}/g,'[手机号]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[邮箱]');
 function make(data){
  const rows=(xs,comments=false)=>xs.slice(-500).map((r,i)=>({second:Number(r.second),text:clean(r.text).slice(0,500),...(comments?{id:i,reviewed:data.marked.has(r.id)}:{})})).filter(r=>Number.isFinite(r.second)&&r.second>=0&&r.text);
  return {id:crypto.randomUUID(),name:clean(data.name).trim().slice(0,60)||'未命名场次',savedAt:new Date().toISOString(),mode:data.mode,source:clean(data.source).slice(0,180),profile:data.profile,at:Math.max(0,Number(data.at)||0),comments:rows(data.comments,true),speech:rows(data.speech),notes:clean(data.notes).slice(0,3000),report:clean(data.report).length>120000?clean(data.report).slice(0,120000)+'\n[保存报告达到文本上限，后续内容未保存；请使用完整导出。]':clean(data.report)};
 }
 function read(storage){
  try{const raw=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(raw)?raw.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&Array.isArray(x.comments)&&Array.isArray(x.speech)&&typeof x.report==='string').slice(0,MAX):[];}catch{return [];}
 }
 function save(storage,item){
  const old=read(storage);
  if(old.length>=MAX)throw Error('已保存8份记录，请先删除不需要的场次。');
  const next=[item,...old],encoded=JSON.stringify(next);
  if(encoded.length>MAX_CHARS)throw Error('本地历史存储空间不足，请导出并删除旧记录。');
  storage.setItem(KEY,encoded);
  return next;
 }
 function remove(storage,id){
  const next=read(storage).filter(x=>x.id!==id);
  storage.setItem(KEY,JSON.stringify(next));return next;
 }
 return {make,read,save,remove,clean,MAX};
})();
if(typeof module!=='undefined')module.exports=LiveOpsHistory;

let selectedArchiveId=null,historyOriginalMode=null;
const sourceLabel=m=>m==='live'?'真实采集':m==='demo'?'模拟案例':m==='history'?'历史回放':'资料回放';
function renderHistory(){
 let records=[];try{records=LiveOpsHistory.read(localStorage)}catch{}
 $('archive-list').innerHTML=records.length?'<div class="table-overflow"><table class="strategy-table"><thead><tr><th>场次 / 保存时间</th><th>来源</th><th>观察时长</th><th>评论 / 字幕</th><th>操作</th></tr></thead><tbody>'+records.map(r=>'<tr><td><strong>'+escapeHtml(r.name)+'</strong><div class="muted small">'+escapeHtml(new Date(r.savedAt).toLocaleString('zh-CN'))+'</div></td><td>'+sourceLabel(r.mode)+'</td><td>'+time(r.at)+'</td><td>'+r.comments.length+' / '+r.speech.length+'</td><td><div class="filters"><button class="btn btn-ghost" data-archive-open="'+escapeHtml(r.id)+'">回放</button><button class="btn btn-ghost" data-archive-report="'+escapeHtml(r.id)+'">导出</button><button class="btn btn-ghost" data-archive-delete="'+escapeHtml(r.id)+'">删除</button></div></td></tr>').join('')+'</tbody></table></div>':'<div class="empty">还没有保存的场次。回到监控台，命名并保存当前记录。</div>';
 $('archive-count').textContent=records.length+' / '+LiveOpsHistory.MAX+' 份';
}
function saveCurrentArchive(){
 try{
  const {s,c}=visible();if(!s.length&&!c.length)throw Error('当前没有记录可以保存');
  const name=$('session-name').value.trim()||'场次 '+new Date().toLocaleString('zh-CN');
  const item=LiveOpsHistory.make({name,mode:sourceMode(),source,profile:activeProfile(),at:current,comments:c,speech:s,notes:$('notes').value,marked,report:buildReport()});
  LiveOpsHistory.save(localStorage,item);$('session-status').textContent='已保存到历史场次：'+item.name;renderHistory();
 }catch(e){$('session-status').textContent='保存失败：'+e.message;}
}
function openArchive(item){
 if(mode==='live'&&liveState?.active&&!confirm('当前实时监控仍在进行。打开历史回放会离开当前工作台；直播评论仍由源页面采集，可重新连接。继续？'))return;
 load(item.speech,item.comments,'历史回放 · '+item.name+' · '+sourceLabel(item.mode),'history');
 selectedArchiveId=item.id;historyOriginalMode=item.mode;
 $('strategy-profile').value=item.profile==='travel'?'travel':'general';refreshFilter();
 duration=Math.max(duration,item.at);current=duration;$('seek').max=duration;
 marked=new Set(comments.map((r,i)=>item.comments[i]?.reviewed?r.id:null).filter(x=>x!==null));
 $('notes').value=item.notes||'';$('session-name').value=item.name;
 $('mode').textContent='历史回放';$('notice').textContent='已保存的本地历史记录 · '+item.name+' · 原始来源：'+sourceLabel(item.mode)+'。非实时连接。';
 render();showPage('workspace');
}
function initHistory(){
 $('save-session').onclick=saveCurrentArchive;$('archive-refresh').onclick=renderHistory;
 $('archive-list').onclick=e=>{
  const b=e.target.closest('[data-archive-open],[data-archive-report],[data-archive-delete]');if(!b)return;
  const id=b.dataset.archiveOpen||b.dataset.archiveReport||b.dataset.archiveDelete;
  const item=LiveOpsHistory.read(localStorage).find(x=>x.id===id);if(!item)return;
  if(b.dataset.archiveOpen)openArchive(item);
  else if(b.dataset.archiveReport)download('LiveOps-历史复盘-'+item.name.replace(/[\\/:*?"<>|]/g,'_')+'.txt',item.report);
  else if(confirm('确定删除这份历史场次？此操作不会影响当前监控，也不会删除已导出的文件。')){
   try{LiveOpsHistory.remove(localStorage,id);renderHistory();if(selectedArchiveId===id)selectedArchiveId=null;}catch(e){$('archive-status').textContent=e.message;}
  }
 };
 renderHistory();
}
