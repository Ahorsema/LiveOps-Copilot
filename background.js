'use strict';
const KEY='liveopsSession';
const MAX=500;
let chain=Promise.resolve();
async function getSession(){return (await chrome.storage.session.get(KEY))[KEY]||null;}
async function save(session){await chrome.storage.session.set({[KEY]:session});}
async function handle(msg,sender){
 const state=await getSession();
 if(msg.type==='start'){
  if(sender.tab||!Number.isInteger(msg.tabId))return {ok:false,error:'无效启动来源'};
  const next={id:crypto.randomUUID(),tabId:msg.tabId,started:Date.now(),active:true,status:'等待选择评论',events:[],total:0,seq:0,speech:[],speechTotal:0,ended:null};
  await save(next);
  return {ok:true,id:next.id};
 }
 if(msg.type==='clear'){
  if(sender.url!==chrome.runtime.getURL('index.html'))return {ok:false,error:'无效清除来源'};
  if('sessionId' in msg&&state&&msg.sessionId!==state.id)return {ok:false,error:'场次已切换，请刷新后再清空'};
  await chrome.storage.session.remove(KEY);return {ok:true};
 }
 if(msg.type==='stop'){
  if(sender.tab&&sender.tab.url!==chrome.runtime.getURL('index.html')&&sender.tab.id!==state?.tabId)return {ok:false};
  if('sessionId' in msg&&state&&msg.sessionId!==state.id)return {ok:false,error:'场次已切换'};
  if(state?.active){state.active=false;state.ended=Date.now();state.status='已停止';await save(state);}
  return {ok:true};
 }
 if(msg.type==='state')return {ok:true,state};
 if(msg.type==='speech'){
  if(sender.url!==chrome.runtime.getURL('index.html')||!state?.active||msg.sessionId!==state.id)return {ok:false,error:'语音会话无效或已停止'};
  state.speech=state.speech||[];state.speechTotal=state.speechTotal||0;
  const elapsed=(Date.now()-state.started)/1000;
  for(const item of (Array.isArray(msg.segments)?msg.segments:[]).slice(0,50)){
   if(typeof item?.text!=='string'||!Number.isFinite(item.second)||item.second<0||item.second>elapsed+3)continue;
   const text=item.text.trim().slice(0,500);if(!text)continue;
   state.speech.push({second:item.second,text});state.speechTotal++;
  }
  state.speech=state.speech.sort((a,b)=>a.second-b.second).slice(-MAX);await save(state);return {ok:true};
 }
 if(!state||sender.tab?.id!==state.tabId||!state.active)return {ok:false,error:'会话已停止'};
 if(msg.type==='captureStatus'){
  if(msg.sessionId!==state.id)return {ok:false,error:'场次已切换'};
  state.status=String(msg.status||'').slice(0,100);await save(state);return {ok:true,id:state.id};
 }
 if(msg.type==='events'){
  if(msg.sessionId!==state.id)return {ok:false,error:'会话已切换'};
  for(const item of (Array.isArray(msg.events)?msg.events:[]).slice(0,100)){
   if(typeof item!=='string')continue;
   const text=item.trim().slice(0,500);
   if(!text)continue;
   state.events.push({id:state.seq++,second:Math.max(0,(Date.now()-state.started)/1000),text});
   state.total++;
  }
  state.events=state.events.slice(-MAX);state.status='采集可见评论中';await save(state);return {ok:true};
 }
 return {ok:false,error:'未知消息'};
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{chain=chain.then(()=>handle(msg,sender)).then(reply,e=>reply({ok:false,error:String(e.message)}));return true;});
chrome.tabs.onRemoved.addListener(id=>{chain=chain.then(async()=>{const state=await getSession();if(state?.tabId===id&&state.active){state.active=false;state.ended=Date.now();state.status='源网页已关闭';await save(state)}}).catch(()=>{});});
chrome.tabs.onUpdated.addListener((id,info)=>{if(info.status!=='loading')return;chain=chain.then(async()=>{const state=await getSession();if(state?.tabId===id&&state.active){state.active=false;state.ended=Date.now();state.status='源网页已重新加载，请重新启动';await save(state)}}).catch(()=>{});});
