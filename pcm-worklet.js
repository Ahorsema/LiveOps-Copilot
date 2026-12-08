'use strict';
class LiveOpsPCM extends AudioWorkletProcessor {
 constructor(){super();this.buffer=new Float32Array(4096);this.pos=0;}
 process(inputs){
  const ch=inputs[0]?.[0];
  if(ch){for(let i=0;i<ch.length;i++){
   this.buffer[this.pos++]=ch[i];
   if(this.pos===this.buffer.length){this.port.postMessage(this.buffer,[this.buffer.buffer]);this.buffer=new Float32Array(4096);this.pos=0;}
  }}
  // Output remains silent; the original tab keeps its own playback.
  return true;
 }
}
registerProcessor('liveops-pcm',LiveOpsPCM);
