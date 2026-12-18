"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const summarize = require("../../../web/js/performance/benchmarks.js");

// Synthetic values for arithmetic tests only. They are never loaded by the UI.
function fixture() {
  const input = {reference:"x", from:-1, to:1, points:5, operators:1, tolerance:1e-6, batch_size:3};
  return [10,8,12, 4,6,5, 25,21,20].map((elapsed_ms, i) => ({
    elapsed_ms, input:{...input}, workers:1 + Math.floor(i / 3), repetition:1 + i % 3,
    source:"coordinator", simulated:false, machine_id:"test", failure_injected:false, status:"completed"
  }));
}

test("no data yields an empty series, never simulator timings", () => {
  assert.deepEqual(summarize([]), []);
  const rows = fixture();
  rows[0].simulated = true;
  assert.throws(() => summarize(rows));
});

test("medians preserve run order and show slowdowns", () => {
  const jobs = fixture().reverse();
  const result = summarize(jobs);
  assert.deepEqual(result.map(r => r.median_ms), [10,5,21]);
  assert.deepEqual(result[0].elapsed_ms, [10,8,12]);
  assert.deepEqual(result.map(r => r.speedup), [1,2,10/21]);
});

test("incomplete, duplicated, failed and mixed workloads cannot be compared", () => {
  assert.throws(() => summarize(fixture().slice(1)));
  for (const patch of [{workers:10}, {failure_injected:true}, {repetition:2}, {elapsed_ms:0},
    {status:"cancelled"}, {machine_id:"another"}, {source:"browser"}]) {
    const jobs = fixture();
    Object.assign(jobs[0], patch);
    assert.throws(() => summarize(jobs));
  }
  const jobs = fixture();
  jobs[4].input.batch_size++;
  assert.throws(() => summarize(jobs));
});
