const $=id=>document.getElementById(id);
$('start').onclick=async()=>{
 let startedId=null;
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id || !/^https?:/.test(tab.url||''))throw Error('请先打开直播网页');
  const existing=(await chrome.runtime.sendMessage({type:'state'}))?.state;
  if(existing&&(existing.total||existing.speechTotal)&&!confirm('开始新场次将替换当前临时记录。若尚未保存，请先返回工作台保存。继续开始？'))return;
  const res=await chrome.runtime.sendMessage({type:'start',tabId:tab.id});
  if(!res.ok)throw Error(res.error);startedId=res.id;
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:['capture.js']});
  window.close();
 }catch(e){if(startedId)await chrome.runtime.sendMessage({type:'stop',sessionId:startedId}).catch(()=>{});$('status').textContent=e.message;}
};
$('view').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('index.html')});
$('stop').onclick=async()=>{await chrome.runtime.sendMessage({type:'stop'});$('status').textContent='监控已停止。'};
