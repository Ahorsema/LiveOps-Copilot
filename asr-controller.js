'use strict';
const ASR_URL='http://127.0.0.1:8765';
class LiveAsr{
 constructor(opts){this.opts=opts;this.generation=0;this.active=false;this.queue=[];}
 stop(message){
  const was=this.active;this.generation++;this.active=false;this.abort?.abort();this.abort=null;
  this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
  if(this.node){this.node.port.onmessage=null;this.node.disconnect();this.node=null;}
  if(this.source){this.source.disconnect();this.source=null;}
  this.context?.close().catch(()=>{});this.context=null;this.queue=[];this.busy=false;this.buffer=null;this.opts.onSample?.(null);
  if(was||message)this.opts.status(message?'连接中断':'已停止',message||'声音已停止；不足一个完整片段的末尾音频不保留。',false);
 }
 async start(){
  const session=this.opts.getSession();const token=this.opts.token();
  if(this.active)return;
  if(!session?.active){this.opts.status('未启动','请先启动真实评论监控。',false);return;}
  if(!token){this.opts.status('缺少连接码','请先启动 start-asr.cmd 并粘贴连接码。',false);return;}
  this.active=true;const id=++this.generation;
  this.opts.status('等待共享','在浏览器选择同一个直播标签页，并勾选共享标签页音频。',true);
  let stream;
  try{
   if(!navigator.mediaDevices?.getDisplayMedia)throw Error('当前浏览器不支持标签页音频共享，请升级 Edge/Chrome。');
   // Must run directly in click activation. Never request microphone permissions.
   stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:true,systemAudio:'exclude',windowAudio:'exclude',selfBrowserSurface:'exclude',surfaceSwitching:'exclude'});
   if(id!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
   this.stream=stream;
   if(stream.getVideoTracks()[0]?.getSettings().displaySurface!=='browser')throw Error('请共享单个直播浏览器标签页，而不是整个屏幕或窗口。');
   if(!stream.getAudioTracks().length)throw Error('未获得标签页音频。请重新选择并勾选共享音频。');
   for(const t of stream.getTracks())t.addEventListener('ended',()=>{if(id===this.generation)this.stop('浏览器已停止共享。');},{once:true});
   const context=new AudioContext();this.context=context;
   await context.resume();
   const controller=new AbortController();this.abort=controller;
   const res=await fetch(ASR_URL+'/health',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
   if(!res.ok)throw Error(res.status===401?'连接码无效，请检查启动窗口。':'本地语音服务未就绪。');
   const health=await res.json();if(health.service!=='liveops-asr'||!health.ready)throw Error('语音服务未就绪。');
   if(id!==this.generation)return;
   await context.audioWorklet.addModule('pcm-worklet.js');
   if(id!==this.generation)return;
   this.source=context.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
   this.node=new AudioWorkletNode(context,'liveops-pcm',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit'});
   this.chunkSeconds=health.chunk_seconds===10?10:6;this.modelName=typeof health.model==='string'?health.model:'本地模型';this.rate=context.sampleRate;this.buffer=new Float32Array(Math.round(this.rate*this.chunkSeconds));this.pos=0;this.frames=0;this.dropped=0;this.busy=false;this.queue=[];
   this.sessionId=session.id;this.offset=Math.max(0,(Date.now()-session.started)/1000);this.token=token;
   this.node.port.onmessage=e=>{if(id===this.generation)this.receive(e.data,id)};
   this.source.connect(this.node);this.node.connect(context.destination);
   this.opts.status('转写中','已共享标签页音频 · '+this.modelName+' 模型 · 每约 '+this.chunkSeconds+' 秒识别一段，首次可能较慢。',true);
  }catch(e){
   if(id!==this.generation){stream?.getTracks().forEach(t=>t.stop());return;}
   const message=e.name==='NotAllowedError'?'未授权共享，声音未采集。':e.message;
   this.stop(message==='Failed to fetch'?'无法连接本地服务，请先运行 start-asr.cmd，等待模型就绪。':message);
  }
 }
 receive(data,id){
  if(!this.active||id!==this.generation)return;
  if(this.opts.getSession()?.id!==this.sessionId||!this.opts.getSession()?.active){this.stop();return;}
  for(let i=0;i<data.length;){
   const n=Math.min(data.length-i,this.buffer.length-this.pos);
   this.buffer.set(data.subarray(i,i+n),this.pos);this.pos+=n;i+=n;
   if(this.pos===this.buffer.length){
    const second=this.offset+this.frames/this.rate;this.frames+=this.buffer.length;
    const wav=encodePcmWav(this.buffer,this.rate);this.pos=0;
    this.opts.onSample?.(wav);
    if(this.queue.length>=3){this.queue.shift();this.dropped++;}
    this.queue.push({second,wav,duration:this.buffer.length/this.rate});this.pump(id);
   }
  }
 }
 async pump(id){
  if(this.busy||!this.active||id!==this.generation)return;
  this.busy=true;
  try{
   while(this.queue.length&&id===this.generation){
    const item=this.queue.shift();
    this.opts.status('转写中','正在识别 · 待处理 '+this.queue.length+' 段'+(this.dropped?' · 跳过 '+this.dropped+' 段（电脑处理速度不足）':''),true);
    const res=await fetch(ASR_URL+'/transcribe',{method:'POST',headers:{Authorization:'Bearer '+this.token,'Content-Type':'audio/wav'},body:item.wav,signal:AbortSignal.any([this.abort.signal,AbortSignal.timeout(120000)])});
    if(!res.ok)throw Error('语音服务返回 '+res.status+'，请检查启动窗口。');
    const result=await res.json();
    if(id!==this.generation)return;
    const seg=(result.segments||[]).filter(s=>Number.isFinite(s.start)&&s.start>=0&&s.start<=item.duration&&typeof s.text==='string').map(s=>({second:item.second+s.start,text:s.text.replace(/1[3-9]\d{9}/g,'[手机号]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[邮箱]')}));
    if(seg.length)await this.opts.publish(this.sessionId,seg);
    const level=result.signal?.rms_dbfs;
    const signalInfo=Number.isFinite(level)?' · 音频 '+level.toFixed(1)+' dBFS'+(level < -50?'（音量过低，请检查声音）':''):'';
    if(id===this.generation)this.opts.status('转写中',this.modelName+' 模型 · 上段识别 '+(Number.isFinite(result.processing_seconds)?result.processing_seconds+' 秒':'完成')+' · 待处理 '+this.queue.length+' 段'+(this.dropped?' · 累计跳过 '+this.dropped+' 段':'')+signalInfo,true);
   }
  }catch(e){if(id===this.generation)this.stop(e.message);}
  finally{if(id===this.generation)this.busy=false;}
 }
}
