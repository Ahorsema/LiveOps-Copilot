/* LiveOps Copilot Pro · CASE 001
   Isolated case-study workspace. It never reads or mutates the active live session. */
(() => {
  'use strict';
  const data = window.CASE001_DATA;
  if (!data) return;
  const $ = id => document.getElementById(id);
  const state = { tab: 'overview', hypothesis: data.hypotheses[0]?.id || null, evidence: null };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
  const number = value => Number(value).toLocaleString('zh-CN');
  const money = (value, digits=0) => '¥' + Number(value).toLocaleString('zh-CN', {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  const pct = (n, d, digits=1) => d ? (100*n/d).toFixed(digits)+'%' : '—';
  const pp = (a,b,digits=2) => ((b-a)*100).toFixed(digits)+' 个百分点';
  const evidence = id => data.comments.find(x => x.id === id) || data.transcripts.find(x => x.id === id) || null;

  function renderKpis() {
    const s = data.session;
    const cards = [
      ['直播曝光', number(s.live_impressions), '60 分钟观察窗口'],
      ['进入直播间', number(s.room_entrants), '进房率 ' + pct(s.room_entrants, s.live_impressions)],
      ['商品点击率', pct(s.clicks, s.card_impressions), number(s.clicks) + ' 次点击 / ' + number(s.card_impressions) + ' 次商品卡曝光'],
      ['支付 GMV', money(s.paid_gmv_rmb), s.paid_orders + ' 笔支付订单'],
      ['评论样本', number(s.comments), '已归类的用户互动'],
      ['点击支付转化率', pct(s.paid_orders, s.clicks), '支付订单 / 商品点击'],
      ['下单支付完成率', pct(s.paid_orders, s.orders), s.orders + ' 笔创建订单'],
      ['客单价口径', money(data.product.price_rmb), '双人套餐指定基础日期起']
    ];
    $('case-kpis').innerHTML = cards.map(([label,value,note]) =>
      `<article class="case-kpi"><div class="case-kpi-label">${label}</div><div class="case-kpi-value">${value}</div><div class="case-kpi-note">${note}</div></article>`
    ).join('');
  }

  function renderOverview() {
    const s = data.session;
    const funnel = [
      ['直播曝光', s.live_impressions, '—'],
      ['进入直播间', s.room_entrants, pct(s.room_entrants, s.live_impressions)],
      ['商品卡曝光', s.card_impressions, pct(s.card_impressions, s.live_impressions)],
      ['商品点击', s.clicks, pct(s.clicks, s.card_impressions)],
      ['创建订单', s.orders, pct(s.orders, s.clicks)],
      ['完成支付', s.paid_orders, pct(s.paid_orders, s.orders)]
    ];
    const max = funnel[0][1];
    $('case-funnel').innerHTML = funnel.map(([label,value,rate]) =>
      `<div class="case-bar-row"><span>${label}</span><div class="case-bar-track"><i style="width:${Math.max(1,value/max*100)}%"></i></div><strong>${number(value)}</strong><small>${rate}</small></div>`
    ).join('');

    const maxNeed = Math.max(...data.comment_categories.map(x => x.count));
    $('case-demand').innerHTML = data.comment_categories.map(item =>
      `<div class="case-bar-row"><span>${esc(item.name)}</span><div class="case-bar-track"><i style="width:${item.count/maxNeed*100}%"></i></div><strong>${number(item.count)}</strong><small>${pct(item.count,s.comments)}</small></div>`
    ).join('');

    $('case-traffic').innerHTML = `
      <thead><tr><th>流量来源</th><th class="num">进房人数</th><th class="num">商品卡曝光</th><th class="num">点击</th><th class="num">点击率</th><th class="num">支付订单</th><th class="num">点击支付转化率</th></tr></thead>
      <tbody>${data.traffic.map(t => `<tr>
        <td>${esc(t.source)}</td><td class="num">${number(t.room_entrants)}</td>
        <td class="num">${number(t.card_impressions)}</td><td class="num">${number(t.clicks)}</td>
        <td class="num">${pct(t.clicks,t.card_impressions,2)}</td><td class="num">${t.paid_orders}</td>
        <td class="num">${pct(t.paid_orders,t.clicks,2)}</td></tr>`).join('')}</tbody>`;

    const p = data.product;
    $('case-includes').innerHTML = p.includes.map(x => `<li>${esc(x)}</li>`).join('');
    $('case-excludes').innerHTML = p.excludes.map(x => `<li>${esc(x)}</li>`).join('');
    $('case-rules').innerHTML = p.rules.map(x => `<li>${esc(x)}</li>`).join('');
    $('case-family-policy').textContent = p.family_policy;
    $('case-overview-note').textContent =
      `价格与权益、日期与预约、套餐内容三类问题合计 ${number(data.comment_categories.slice(0,3).reduce((n,x)=>n+x.count,0))} 条，占评论分类样本 ${pct(data.comment_categories.slice(0,3).reduce((n,x)=>n+x.count,0),s.comments)}。`;
  }

  function renderDiagnosis() {
    const selected = data.hypotheses.find(x => x.id === state.hypothesis) || data.hypotheses[0];
    $('case-hypotheses').innerHTML = data.hypotheses.map(h =>
      `<button class="case-hypothesis ${h.id===selected.id?'active':''}" type="button" data-case-hyp="${h.id}">
        <span class="case-priority ${h.priority.toLowerCase()}">${esc(h.priority)} · ${esc(h.confidence)}置信度</span>
        <strong>${esc(h.id)}｜${esc(h.title)}</strong><small>${esc(h.diagnosis)}</small>
      </button>`
    ).join('');
    $('case-hypotheses').querySelectorAll('[data-case-hyp]').forEach(button => {
      button.addEventListener('click', () => {
        state.hypothesis = button.dataset.caseHyp;
        state.evidence = null;
        renderDiagnosis();
      });
    });

    $('case-diagnosis-badge').textContent = selected.priority + ' · ' + selected.confidence + '置信度';
    $('case-diagnosis-badge').className = 'pill ' + (selected.priority === 'P1' ? 'Pending' : 'ok');
    $('case-diagnosis-detail').innerHTML = `
      <div class="case-diagnosis-row"><b>诊断判断</b><p>${esc(selected.diagnosis)}</p></div>
      <div class="case-diagnosis-row"><b>业务影响</b><p>${esc(selected.impact)}</p></div>
      <div class="case-diagnosis-row"><b>建议动作</b><p>${esc(selected.action)}</p></div>
      <div class="case-diagnosis-row"><b>验证指标</b><p>${esc(selected.metric)}</p></div>
      <div class="case-diagnosis-row"><b>风险与待补数据</b><p>${esc(selected.risk)}</p></div>`;

    const rows = selected.evidence.map(evidence).filter(Boolean);
    if (!state.evidence || !rows.some(x => x.id === state.evidence)) state.evidence = rows[0]?.id || null;
    $('case-evidence-list').innerHTML = rows.map(item => {
      const type = item.id.startsWith('C-') ? '用户评论' : '主播话术';
      return `<button type="button" class="case-evidence-item ${item.id===state.evidence?'active':''}" data-case-evidence="${item.id}">
        <small>${esc(item.id)} · ${esc(item.time)} · ${type}</small><span>${esc(item.text)}</span>
      </button>`;
    }).join('') || '<p class="muted small">当前诊断暂无可展示的证据片段。</p>';
    $('case-evidence-list').querySelectorAll('[data-case-evidence]').forEach(button => {
      button.addEventListener('click', () => {
        state.evidence = button.dataset.caseEvidence;
        renderEvidence(rows);
      });
    });
    renderEvidence(rows);
  }

  function renderEvidence(rows) {
    const item = (rows || []).find(x => x.id === state.evidence) || evidence(state.evidence);
    if (!item) {
      $('case-evidence-detail').textContent = '选择一条证据查看原文。';
      return;
    }
    const isComment = item.id.startsWith('C-');
    $('case-evidence-detail').innerHTML = `
      <div class="case-evidence-meta">${esc(item.id)} · ${esc(item.time)} · ${isComment?'用户评论':'主播话术（字幕转写）'}</div>
      <blockquote>“${esc(item.text)}”</blockquote>
      <p>${esc(isComment ? item.insight : item.issue)}</p>`;
    $('case-evidence-list').querySelectorAll('[data-case-evidence]').forEach(button =>
      button.classList.toggle('active', button.dataset.caseEvidence === item.id)
    );
  }

  function renderExperiment() {
    const e = data.experiment, A = e.A, B = e.B;
    $('case-experiment-title').textContent = e.title;
    $('case-experiment-window').textContent = e.window;
    $('case-experiment-assignment').textContent = e.assignment;
    $('case-experiment-arms').innerHTML = [
      ['A',A,false],['B',B,true]
    ].map(([label,x,featured]) => `<article class="case-arm ${featured?'featured':''}">
      <span class="case-priority">${label} 组</span><h3>${esc(x.name)}</h3>
      <div class="case-arm-orders">${number(x.orders)} <small>笔归因订单</small></div>
      <p>${esc(x.description)}</p>
      <div class="case-arm-meta"><span>有效曝光 <b>${number(x.impressions)}</b></span><span>商品点击 <b>${number(x.clicks)}</b></span><span>GMV <b>${money(x.gmv)}</b></span></div>
    </article>`).join('');

    const metrics = [
      {label:'商品点击率',a:A.clicks/A.impressions,b:B.clicks/B.impressions,fmt:v=>(v*100).toFixed(2)+'%'},
      {label:'点击后归因订单率',a:A.orders/A.clicks,b:B.orders/B.clicks,fmt:v=>(v*100).toFixed(2)+'%'},
      {label:'每次有效曝光 GMV',a:A.gmv/A.impressions,b:B.gmv/B.impressions,fmt:v=>money(v,2)}
    ];
    $('case-experiment-metrics').innerHTML = metrics.map(m => {
      const max = Math.max(m.a,m.b);
      return `<div class="case-compare-row"><b>${m.label}</b>
        <div class="case-compare-cell"><strong>A 组 · ${m.fmt(m.a)}</strong><div class="case-compare-track"><i style="width:${m.a/max*100}%"></i></div></div>
        <div class="case-compare-cell b"><strong>B 组 · ${m.fmt(m.b)}</strong><div class="case-compare-track"><i style="width:${m.b/max*100}%"></i></div></div>
      </div>`;
    }).join('');

    const ctrA=A.clicks/A.impressions, ctrB=B.clicks/B.impressions;
    const cvrA=A.orders/A.clicks, cvrB=B.orders/B.clicks;
    const gmvLift=(B.gmv/A.gmv-1)*100;
    $('case-experiment-conclusion').innerHTML =
      `B 组商品点击率较 A 组高 <strong>${pp(ctrA,ctrB)}</strong>；点击后归因订单率高 <strong>${pp(cvrA,cvrB)}</strong>；GMV 高 <strong>${gmvLift.toFixed(1)}%</strong>。结果方向支持继续扩大验证，但当前展示不足以单独证明统计显著性或因果关系。`;
  }

  function renderActions() {
    $('case-actions').innerHTML = data.actions.map(action => `
      <article class="case-action-row">
        <div class="case-action-when">${esc(action.when)}</div>
        <div><h3>${esc(action.title)} <span class="case-owner">${esc(action.owner)}</span></h3>
          <p>${esc(action.detail)}</p><p><b>成功标准：</b>${esc(action.success)}</p></div>
      </article>`).join('');
  }

  function reportText() {
    const s=data.session, p=data.product, e=data.experiment;
    const lines = [
      'LiveOps Copilot Pro｜旗舰案例 CASE 001',
      data.title,
      data.subtitle,
      '',
      '【商品信息】',
      `${p.name}；${money(p.price_rmb)}，${p.price_basis}`,
      '包含：'+p.includes.join('；'),
      '不包含：'+p.excludes.join('；'),
      '',
      '【经营总览】',
      `直播曝光 ${number(s.live_impressions)}；进房 ${number(s.room_entrants)}；商品卡曝光 ${number(s.card_impressions)}；点击 ${number(s.clicks)}；创建订单 ${s.orders}；支付订单 ${s.paid_orders}；GMV ${money(s.paid_gmv_rmb)}。`,
      `商品点击率 ${pct(s.clicks,s.card_impressions)}；点击支付转化率 ${pct(s.paid_orders,s.clicks)}；下单支付完成率 ${pct(s.paid_orders,s.orders)}。`,
      '',
      '【问题诊断】',
      ...data.hypotheses.flatMap(h => [`${h.id}｜${h.title}`,h.diagnosis,'影响：'+h.impact,'动作：'+h.action,'指标：'+h.metric,'证据：'+h.evidence.join('、'),'']),
      '【A/B 优化实验】',
      `实验：${e.title}；${e.window}；${e.assignment}`,
      `A 组：曝光 ${e.A.impressions}、点击 ${e.A.clicks}、归因订单 ${e.A.orders}、GMV ${money(e.A.gmv)}。`,
      `B 组：曝光 ${e.B.impressions}、点击 ${e.B.clicks}、归因订单 ${e.B.orders}、GMV ${money(e.B.gmv)}。`,
      '',
      '【行动计划】',
      ...data.actions.map(a => `${a.when}｜${a.title}（${a.owner}）：${a.detail} 成功标准：${a.success}`),
      '',
      '数据口径说明：详见项目说明。'
    ];
    return lines.join('\n');
  }

  function exportReport() {
    const blob = new Blob([reportText()], {type:'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'LiveOps-Copilot-Pro-CASE001-案例报告.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('[data-case-tab]').forEach(button => {
      const active = button.dataset.caseTab === tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('[data-case-view]').forEach(view => {
      view.hidden = view.dataset.caseView !== tab;
    });
  }

  document.querySelectorAll('[data-case-tab]').forEach(button =>
    button.addEventListener('click', () => setTab(button.dataset.caseTab))
  );
  $('case-export').addEventListener('click', exportReport);
  $('case-back-workspace').addEventListener('click', () => showPage('workspace'));
  $('case-shortcut').addEventListener('click', () => showPage('case-study'));

  renderKpis();
  renderOverview();
  renderDiagnosis();
  renderExperiment();
  renderActions();
  setTab('overview');
})();
