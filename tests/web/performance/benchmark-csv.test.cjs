"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const csv = require("../../../web/js/performance/csv.js");
const summarize = require("../../../web/js/performance/benchmarks.js");
const input = {reference: "exp(x)", from: -1, to: 1, operators: 7, points: 101, batch_size: 500, tolerance: 1e-6};
const times = [[10000,8000,12000],[4000,6000,5000],[25000,21000,20000]];
function fixture() {
  return times.flat().map((elapsed_ms, i) => ({
    source: "coordinator", input, machine_id: "test", job_id: "T-" + i, status: "completed",
    elapsed_ms, workers: Math.floor(i / 3) + 1, repetition: 1 + i % 3, simulated: false, failure_injected: false
  }));
}

test("all nine example rows are explicitly marked and retain the unrounded ratio", () => {
  const lines = csv(input, summarize.rows(times)).trim().split("\r\n");
  assert.equal(lines.length, 10);
  assert.ok(lines.slice(1).every(line => line.startsWith('"example","","",')));
  assert.equal(Number(lines[9].split(",")[7]), 10 / 21);
  assert.equal(Number(lines[9].split(",")[15]), 129958);
});

test("unsorted real records keep the job identifiers paired with their original values", () => {
  const result = csv(null, [], fixture().reverse()).trim().split("\r\n");
  assert.match(result[1], /^"coordinator","test","T-0",1,1,10000,10000,1,/);
  assert.match(result[9], /^"coordinator","test","T-8",3,3,20000,21000,/);
  assert.ok(result.every(row => row.split(",").length === 17));
});

test("the exporter guards formula-like identifiers and quotes, but leaves negative numbers numeric", () => {
  const jobs = fixture();
  for (const job of jobs) job.machine_id = ' =x,"demo"';
  jobs[0].job_id = "\n@text";
  const line = csv(null, [], jobs).split("\r\n")[1];
  assert.ok(line.includes('"\u0027 =x,""demo""","\' @text"'));
  assert.ok(line.includes(',"exp(x)",-1,1,'));
});

test("an empty or rejected series has no real CSV", () => {
  assert.throws(() => csv(null, [], []));
  const jobs = fixture();
  jobs[0].simulated = true;
  assert.throws(() => csv(null, [], jobs));
  assert.throws(() => csv(null, [], jobs.slice(1)));
});

test("rounded labels preserve small differences from parity", () => {
  assert.equal(summarize.formatSpeedup(0.99999), "< 1 ×");
  assert.equal(summarize.formatSpeedup(1.00001), "> 1 ×");
  assert.equal(summarize.formatSpeedup(1), "1,000 ×");
});
