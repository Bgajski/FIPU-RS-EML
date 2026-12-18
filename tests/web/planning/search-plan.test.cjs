"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const assess = require("../../../web/js/planning/search-plan.js");
const {searchLimits} = require("../../../web/js/search/limits.js");
const base = {...searchLimits.benchmark, workers: 3};

test("a planning warning is based on tree counts, not a time prediction", () => {
  const main = assess(base);
  assert.deepEqual([main.level, main.total, main.batches, main.last, main.checks],
    ["normal", 129958, 260, 458, 13125758]);
  const large = assess({...base, operators: 8});
  assert.deepEqual([large.level, large.total, large.exact, large.batches, large.last,
    large.checks, large.ratio.toFixed(2), large.all, large.active],
    ["large", 862118, 732160, 1725, 118, 87073918, "6.63", 14656006, 42500]);
  for (const operators of [9, 10]) {
    const row = assess({...base, operators});
    assert.equal(row.level, "over");
    assert.equal(row.total, operators === 9 ? 5840806 : 40239014);
  }
});

test("more workers affect the queue bound, not the number of expressions", () => {
  const small = {...base, operators: 2, batch_size: 3, points: 5};
  const row = assess({...small, workers: 10});
  assert.deepEqual([row.idle, row.total, row.checks, row.batches], [2,22,110,8]);
  assert.equal(assess({...small, workers: 1}).total, row.total);
  assert.equal(assess({...small, workers: 1}).active, 45);
  assert.equal(assess({...small, operators: 0}).ratio, null);
});

test("invalid plans are rejected before any expensive computation", () => {
  for (const [key, values] of Object.entries({
    operators: [-1,11,1.5], points: [1,102,NaN], batch_size: [0,1001,2.1], workers: [0,11,"1"]
  })) for (const value of values) assert.deepEqual(assess({...base,[key]:value}),{error:key});
});

test("the planning view agrees with both chart models, including custom values", () => {
  const work = require("../../../web/js/planning/workload.js");
  const space = require("../../../web/js/planning/space.js");
  for (let k = 0; k <= searchLimits.chartOperators; k++) {
    for (const [points, size, workers] of [[2,1,1], [17,7,5], [101,1000,10]]) {
      const chartRow = work(searchLimits.chartOperators, points, size)[k];
      const estimate = assess({operators: k, points, batch_size: size, workers});
      const chart = space(chartRow, size, workers, searchLimits.readyBatches);
      for (const [key, value] of Object.entries(chart)) assert.equal(estimate[key],value);
    }
  }
});
