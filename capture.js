(()=>{
'use strict';
if(window.__liveopsCapture){window.__liveopsCapture.stop(false);}
let observer=null, stopped=false, sessionId=null, container=null, selector=null, path=[], seen=new WeakMap(), batch=[], flushTimer=null, heartbeat=null;
const bar=document.createElement('div');
bar.style.cssText='position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#151f35;color:#fff;font:14px/1.5 system-ui;padding:12px 18px;border-radius:10px;box-shadow:0 4px 20px #0008;display:flex;gap:12px;align-items:center;max-width:90vw';
const label=document.createElement('span');label.textContent='LiveOps：点击一条完整的评论正文（不要点击昵称）';
const stopBtn=document.createElement('button');stopBtn.textContent='停止';stopBtn.style.cssText='background:#4f638d;color:white;border:0;border-radius:6px;padding:6px 12px;cursor:pointer';bar.append(label,stopBtn);document.documentElement.append(bar);
let highlight=null,oldOutline='';
function clearHighlight(){if(highlight)highlight.style.outline=oldOutline;highlight=null;}
function onMove(e){if(bar.contains(e.target)||!(e.target instanceof HTMLElement))return;clearHighlight();highlight=e.target;oldOutline=highlight.style.outline;highlight.style.outline='2px solid #68a5ff';}
function send(msg){return chrome.runtime.sendMessage(msg).catch(()=>null);}
function stop(notify=true){if(stopped)return;stopped=true;clearHighlight();document.removeEventListener('pointermove',onMove,true);document.removeEventListener('click',pick,true);document.removeEventListener('keydown',onKey,true);observer?.disconnect();clearTimeout(flushTimer);clearInterval(heartbeat);bar.remove();if(notify&&sessionId)send({type:'stop',sessionId});}
window.__liveopsCapture={stop};stopBtn.onclick=()=>stop(true);
function onKey(e){if(e.key==='Escape')stop(true);}
function signature(e){return e.tagName+'|'+Array.from(e.classList).sort().join('.');}
function infer(target){
 // The user chooses comment BODY. Walk up until a repeated sibling row layout is found.
 let n=target, route=[];
 for(let depth=0;n?.parentElement&&depth<8;depth++){
   const parent=n.parentElement, sig=signature(n), siblings=Array.from(parent.children).filter(x=>signature(x)===sig);
   if(siblings.length>=2 && parent!==document.body && parent!==document.documentElement) return {container:parent,signature:sig,path:route.slice()};
   route.unshift(Array.prototype.indexOf.call(parent.children,n));n=parent;
 }
 return null;
}
function clean(text){
 return text.replace(/\s+/g,' ').trim().replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g,'[邮箱已隐藏]').replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g,'[手机号已隐藏]').slice(0,500);
}
function scan(){
 if(stopped||!container?.isConnected)return;
 for(const row of Array.from(container.children)){
  if(signature(row)!==selector)continue;
  let node=row;
  for(const i of path){node=node?.children[i];if(!node)break;}
  if(!node||!node.getClientRects().length)continue;
  // Read only the selected text field, not metadata, profile links, or hidden attributes.
  const text=clean(node.innerText||'');
  if(!text||seen.get(row)===text)continue;
  seen.set(row,text);
  batch.push(text);
 }
 if(batch.length&&!flushTimer)flushTimer=setTimeout(flush,120);
}
async function flush(){flushTimer=null;if(!batch.length||!sessionId)return;const events=batch.splice(0,100);const result=await send({type:'events',sessionId,events});if(!result?.ok){stop(false);return;}if(batch.length)flushTimer=setTimeout(flush,120);}
async function pick(e){
 if(bar.contains(e.target)||!(e.target instanceof HTMLElement))return;
 e.preventDefault();e.stopImmediatePropagation();
 const found=infer(e.target);
 if(!found){label.textContent='没找到重复评论行，请等待多条评论后再点正文（Esc 停止）';return;}
 clearHighlight();document.removeEventListener('pointermove',onMove,true);document.removeEventListener('click',pick,true);
 ({container,signature:selector,path}=found);
 const r=await send({type:'captureStatus',sessionId,status:'采集可见评论中'});if(!r?.ok){stop(false);return;}sessionId=r.id;
 label.textContent='LiveOps 已启用 · 正在读取所选可见评论正文；刷新页面后需重新选择';
 observer=new MutationObserver(scan);observer.observe(container,{childList:true,subtree:true,characterData:true});scan();
 heartbeat=setInterval(async()=>{const r=await send({type:'state'});if(!r?.state?.active||r.state.id!==sessionId){stop(false);return;}if(!container.isConnected){await send({type:'captureStatus',sessionId,status:'评论区域已变化，请重新启动并选择'});stop(false);}},2000);
}
send({type:'state'}).then(r=>{if(stopped)return;if(!r?.state?.active){stop(false);return;}sessionId=r.state.id;document.addEventListener('pointermove',onMove,true);document.addEventListener('click',pick,true);document.addEventListener('keydown',onKey,true);});
})();
