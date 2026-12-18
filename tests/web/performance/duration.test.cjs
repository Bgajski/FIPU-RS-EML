"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const summarize = require("../../../web/js/performance/benchmarks.js");
const durations = require("../../../web/js/performance/duration.js");

// Test input only. These numbers must never be reported as observations.
function fixture() {
  return [10000,8000,12000,4000,6000,5000,25000,21000,20000].map((elapsed_ms, i) => ({
    elapsed_ms, workers: 1 + Math.floor(i / 3), repetition: 1 + i % 3, job_id: "job-" + i,
    input: {reference: "exp(x)", from: -1, to: 1, operators: 7, points: 101, tolerance: 1e-6, batch_size: 500},
    source: "coordinator", simulated: false, machine_id: "test", failure_injected: false, status: "completed"
  }));
}

test("all nine points are in seconds, grouped by repetition, with the original medians", () => {
  const records = fixture().reverse();
  const series = durations(summarize(records));
  assert.deepEqual(series.map(row => row.seconds), [[10,8,12],[4,6,5],[25,21,20]]);
  assert.deepEqual(series.map(row => row.median), [10,5,21]);
  assert.equal(records.at(-1).elapsed_ms, 10000);
});

test("all nine runs may use a supported trigonometric reference", () => {
  const records = fixture();
  for (const run of records) run.input.reference = "sin(x)";
  assert.equal(summarize(records).length, 3);
});

test("identical but invalid settings do not form a comparable search", () => {
  for (const bad of [{from: 2}, {points: 1}, {reference: "sin(x)+1"}, {operators: 11},
    {tolerance: 0}, {batch_size: -1}, {batch_size: "500"}, {points: 1e9}]) {
    const records = fixture();
    for (const run of records) Object.assign(run.input, bad);
    assert.throws(() => summarize(records));
  }
});

test("job IDs are complete and unique when present", () => {
  const records = fixture();
  records[1].job_id = records[0].job_id;
  assert.throws(() => summarize(records));
  delete records[1].job_id;
  assert.throws(() => summarize(records));
  records.forEach(run => delete run.job_id);
  assert.equal(summarize(records).length, 3);
});

test("bad timing, missing machine and corrupt records are rejected", () => {
  for (const patch of [{elapsed_ms: null}, {elapsed_ms: "10"}, {elapsed_ms: NaN},
    {elapsed_ms: Infinity}, {elapsed_ms: -1}, {machine_id: "  "}, {input: null}]) {
    const records = fixture();
    Object.assign(records[0], patch);
    assert.throws(() => summarize(records));
  }
  assert.throws(() => summarize(null));
});

test("sub-second medians are converted without rounding", () => {
  const records = fixture();
  for (const row of records) row.elapsed_ms /= 100000;
  const result = durations(summarize(records));
  assert.equal(result[0].median, 0.0001);
});
