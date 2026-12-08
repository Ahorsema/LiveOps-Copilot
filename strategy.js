'use strict';
// Deterministic, local operations analytics. No claims about sales or causality.
const LiveOpsStrategy=(()=>{
 const COMMON=[
  {id:'price',name:'价格与优惠',re:/多少钱|多钱|价格|优惠|券|补贴|到手价|折扣|便宜|太贵|差价|收费|加价|费用|全款|尾款/,action:'核对并明确到手价、优惠条件和额外费用，避免口径不一致。',script:'先说明实际到手价格、优惠适用条件，再逐项解释可能的额外费用。',metric:'价格类疑问占比'},
  {id:'purchase',name:'购买与库存',re:/下单|购买|怎么买|怎么拍|拍哪|链接|购物车|库存|有货|售罄|还有吗|什么时候上|意向金/,action:'检查购物车、库存和商品卡，再说明下单及后续流程。',script:'请看对应商品卡，先确认规格和购买条件；如有疑问，可以先咨询客服。',metric:'购买流程疑问占比、商品点击率（手工录入）'},
  {id:'service',name:'售后与交付',re:/退货|退款|退订|取消|售后|核销|改期|发货|物流|快递|到货|保修|换货|几天到|什么时候到/,action:'与客服核实交付和售后规则，统一公开答疑。',script:'交付时间及退换规则以商品详情和实际订单为准，不确定的情况我们先核实。',metric:'售后类疑问占比'},
  {id:'quality',name:'品质与信任',re:/正品|真假|靠谱吗|质量|好不好|检测|认证|保质期|成分|材料|材质|品牌|安全吗|资质|有没有保障/,action:'展示可核验的商品信息和资质，不使用无法证明的承诺。',script:'我们先看产品信息和可核验的说明，并明确适用范围。',metric:'品质类疑问占比'},
  {id:'spec',name:'规格与适用场景',re:/规格|尺码|尺寸|颜色|型号|大小|适合|怎么用|使用方法|功能|区别|效果|款式|容量|重量|怎么选/,action:'把规格差异与适用场景讲清楚，用演示和商品卡进行对应。',script:'先说不同规格分别适合什么场景，再说明选择时需要注意的限制。',metric:'规格类疑问占比'}
 ];
 const TRAVEL=[
  {id:'family',name:'儿童与人数',re:/儿童|小孩|孩子|宝宝|两大|几个人|小朋友|亲子|年龄|占床/,action:'确认儿童年龄、占床、人数、增员收费及适用条件。',script:'先确认出行人数、儿童年龄和是否占床，再按实际规则核算价格。',metric:'儿童人数疑问占比'},
  {id:'hotel',name:'酒店与住宿',re:/酒店|住宿|升房|房间|民宿|泳池|游泳池|房型/,action:'核实具体房型、升级差价与设施开放情况，更新介绍。',script:'酒店安排以实际日期和可订房型为准，设施开放状态需提前确认。',metric:'住宿类疑问占比'},
  {id:'route',name:'行程与定制',re:/行程|路线|定制|乌兰察布|景点|几天|几晚|接送|出发|玩哪里|机票|交通/,action:'补充路线图、交通安排、出发日期及定制边界。',script:'我们按行程图说清包含的内容；个性化要求可以先咨询定制服务。',metric:'行程类疑问占比'}
 ];
 const OTHER={id:'other',name:'其他待确认问题',action:'将原始问题交给运营人工复核，核实事实后再统一回应。',script:'这个问题需要确认具体情况，我们核实后再给您准确答复。',metric:'其他疑问占比'};
 const question=t=>/[？?]|吗[。！!\s]*$|怎么|如何|是否|能不能|可不可以|多少钱|多钱|多久|多大|有没有|哪里|哪[个里天种款]|几[天晚人件]|多少|需要|啥|为什么|啥时候|什么时候|是不是|可否|能否|可以吗|有货吗/.test(t);
 const intents=t=>/想买|想要|怎么买|怎么拍|拍哪|怎么下单|下单|购物车|购买|有货|链接|意向金/.test(t);
 function catalog(profile){return profile==='travel'?[...TRAVEL,...COMMON,OTHER]:[...COMMON,OTHER];}
 function matches(t,profile){return catalog(profile).filter(x=>x.re&&x.re.test(t)).map(x=>x.id);}
 function topic(t,profile){return matches(t,profile)[0]||'other';}
 const rate=(n,d)=>d>0?n/d:null;
 function analyze(speech,comments,end,window,profile,marked=new Set(),coverageStart=null){
  const start=Math.max(0,end-window),rows=comments.filter(x=>x.second<=end&&(start===0?x.second>=0:x.second>start));
  const qs=rows.filter(x=>question(x.text)),prevStart=Math.max(0,start-window);
  const previous=comments.filter(x=>x.second<=start&&(prevStart===0?x.second>=0:x.second>prevStart));
  const prevQs=previous.filter(x=>question(x.text));
  // Compare only two complete windows; the dashboard warns these are captured samples.
  const coverageLimited=Number.isFinite(coverageStart)&&coverageStart>prevStart;
  const canCompare=end>=2*window&&previous.length>0&&rows.length>0&&!coverageLimited;
  const topics=catalog(profile).map(def=>{
   const q=qs.filter(x=>topic(x.text,profile)===def.id);
   const prev=prevQs.filter(x=>topic(x.text,profile)===def.id);
   const pending=q.filter(x=>!marked.has(x.id));
   const recent=q[q.length-1];
   // Only match preceding captions by topic, within 45s; not proof of an answer.
   const related=recent&&def.id!=='other'?speech.filter(x=>x.second<=recent.second&&x.second>=recent.second-45&&matches(x.text,profile).includes(def.id)).sort((a,b)=>b.second-a.second)[0]:null;
   return {id:def.id,name:def.name,count:q.length,pending:pending.length,rate:rate(q.length,rows.length),previousRate:canCompare?rate(prev.length,previous.length):null,action:def.action,script:def.script,metric:def.metric,evidence:recent||null,speech:related||null};
  }).filter(x=>x.count>0).sort((a,b)=>b.pending-a.pending||b.count-a.count||a.id.localeCompare(b.id));
  const speechRows=speech.filter(x=>x.second>=start&&x.second<=end);
  const speechTopics=catalog(profile).filter(x=>x.id!=='other').map(x=>({id:x.id,name:x.name,count:speechRows.filter(y=>matches(y.text,profile).includes(x.id)).length})).filter(x=>x.count>0).sort((a,b)=>b.count-a.count);
  return {end,start,window,profile,coverageLimited,comments:rows.length,questions:qs.length,intents:rows.filter(x=>intents(x.text)).length,questionRate:rate(qs.length,rows.length),previousRate:canCompare?rate(prevQs.length,previous.length):null,topics,coverage:speechRows.length,speechTopics};
 }
 function metrics(input){
  function integer(k){const v=input[k];if(v===''||v==null)throw Error('请填写曝光、点击、订单三项');const n=Number(v);if(!Number.isSafeInteger(n)||n<0)throw Error('曝光、点击、订单须为非负整数');return n;}
  const impressions=integer('impressions'),clicks=integer('clicks'),orders=integer('orders');
  if(clicks>impressions||orders>clicks)throw Error('请使用同一归因口径，订单 ≤ 点击 ≤ 曝光');
  function optional(k){if(input[k]===''||input[k]==null)return null;const n=Number(input[k]);if(!Number.isFinite(n)||n<0)throw Error('消耗、GMV 须为非负数字');return n;}
  const spend=optional('spend'),gmv=optional('gmv');
  return {impressions,clicks,orders,spend,gmv,ctr:rate(clicks,impressions),cvr:rate(orders,clicks),cpa:spend===null?null:rate(spend,orders),roas:spend===null||gmv===null?null:rate(gmv,spend)};
 }
 function compare(a,b){return ['ctr','cvr','cpa','roas','orders'].map(k=>({key:k,a:a[k],b:b[k],delta:a[k]===null||b[k]===null?null:b[k]-a[k]}));}
 function snapshot(analysis,label,mode){return {label:String(label).trim().slice(0,40)||'未命名场次',mode,profile:analysis.profile,coverageLimited:analysis.coverageLimited,window:analysis.window,observed:analysis.end-analysis.start,comments:analysis.comments,questions:analysis.questions,intents:analysis.intents,speechCount:analysis.coverage,speechTopics:analysis.speechTopics,topics:analysis.topics.map(t=>({id:t.id,name:t.name,count:t.count,rate:t.rate}))};}
 return {analyze,metrics,compare,snapshot,catalog,question,topic};
})();
if(typeof module!=='undefined')module.exports=LiveOpsStrategy;
