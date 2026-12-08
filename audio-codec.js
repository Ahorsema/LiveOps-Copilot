'use strict';
// Downsample with a box filter (anti-aliasing) and encode mono PCM WAV.
function encodePcmWav(samples, rate, target=16000) {
 if(!Number.isFinite(rate)||rate<=0||!samples.length)throw Error('Invalid audio');
 const n=Math.floor(samples.length*target/rate);
 const buffer=new ArrayBuffer(44+n*2), d=new DataView(buffer);
 const tag=(at,v)=>{for(let i=0;i<v.length;i++)d.setUint8(at+i,v.charCodeAt(i));};
 tag(0,'RIFF');d.setUint32(4,36+n*2,true);tag(8,'WAVE');tag(12,'fmt ');d.setUint32(16,16,true);
 d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,target,true);d.setUint32(28,target*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);tag(36,'data');d.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){
  const start=i*rate/target,end=(i+1)*rate/target;
  let sum=0,weight=0;
  for(let j=Math.floor(start);j<Math.min(samples.length,Math.ceil(end));j++){
   const w=Math.max(0,Math.min(end,j+1)-Math.max(start,j));sum+=samples[j]*w;weight+=w;
  }
  const v=Math.max(-1,Math.min(1,sum/(weight||1)));
  d.setInt16(44+i*2,v<0?v*32768:v*32767,true);
 }
 return buffer;
}
if(typeof module!=='undefined')module.exports={encodePcmWav};
