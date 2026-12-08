const assert = require('node:assert/strict');
const d = require('../case-study-data.js');
const sum = (xs, key) => xs.reduce((n, x) => n + x[key], 0);
assert.equal(sum(d.traffic,'live_impressions'), d.session.live_impressions);
assert.equal(sum(d.traffic,'room_entrants'), d.session.room_entrants);
assert.equal(sum(d.traffic,'card_impressions'), d.session.card_impressions);
assert.equal(sum(d.traffic,'clicks'), d.session.clicks);
assert.equal(sum(d.traffic,'paid_orders'), d.session.paid_orders);
assert.equal(sum(d.comment_categories,'count'), d.session.comments);
assert.equal(d.session.paid_orders*d.product.price_rmb, d.session.paid_gmv_rmb);
for (const group of [d.experiment.A,d.experiment.B]) {
  assert.equal(group.orders*d.product.price_rmb, group.gmv);
  assert.ok(group.clicks <= group.impressions);
}
const ids = new Set([...d.comments,...d.transcripts].map(x=>x.id));
for (const h of d.hypotheses) for (const id of h.evidence) assert.ok(ids.has(id), `missing evidence ${id}`);
assert.equal(d.hypotheses.length,5);
assert.equal(d.actions.length,4);
console.log('PASS: CASE 001 traffic totals, funnel, GMV, experiment math, and all evidence IDs.');
