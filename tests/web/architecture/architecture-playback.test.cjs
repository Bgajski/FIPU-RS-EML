"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {architectureFrame} = require("../../../web/js/architecture/playback.js");
const simulate = require("../../../web/js/simulation/run.js");
const input = {reference: "exp(x)", from: -1, to: 1, points: 5, operators: 1, tolerance: 1e-6, batch_size: 3};

function recovery() {
  const run = simulate("A-1", input);
  run.step();
  run.stopFirst();
  return run.finish();
}

test("two claims and a stop in the same tick remain separate events", () => {
  const job = recovery();
  const first = architectureFrame(job, 1);
  assert.equal(first.tick, 1);
  assert.equal(first.workers[1].batch_id, null);
  assert.equal(first.workers[0].online, true);
  assert.equal(architectureFrame(job, 2).workers[1].batch_id, "B-002");
  const third = architectureFrame(job, 3);
  assert.equal(third.workers[0].online, false);
  assert.equal(third.batches[0].expires, 3);
  assert.equal(third.batches[0].status, "assigned");
  assert.equal(architectureFrame(job, 4).batches[0].status, "queued");
});

test("reassignment has the earlier match but never the later completion", () => {
  const job = recovery();
  const before = structuredClone(job);
  const frame = architectureFrame(job, 6);
  assert.equal(frame.tick, 6);
  assert.equal(frame.workers[1].batch_id, "B-001");
  assert.equal(frame.batches[0].attempt, 2);
  assert.equal(frame.completed_candidates, 3);
  assert.equal(frame.completed_batches, 1);
  assert.equal(frame.match_count, 1);
  assert.equal(architectureFrame(job, 4).match_count, 0);
  assert.deepEqual(job, before);
});

test("history includes uneven batch lengths and any number of matches", () => {
  const job = simulate("A-2", {...input, batch_size: 4, tolerance: 1e3}).finish();
  const end = architectureFrame(job, job.events.length);
  assert.equal(end.match_count, 4);
  assert.equal(end.completed_candidates, 6);
  assert.equal(end.completed_batches, 2);
  assert.equal(end.status, "completed");
});

test("cancellation preserves work accepted before the last event", () => {
  const run = simulate("A-3", input, 1);
  for (let n = 0; n < 6; n++) run.step();
  const job = run.cancel();
  const end = architectureFrame(job, job.events.length);
  assert.equal(end.completed_candidates, 3);
  assert.equal(end.status, "cancelled");
  assert.deepEqual(end.batches.map(b => b.status), ["completed", "cancelled"]);
  assert.ok(end.workers.every(w => !w.batch_id));
});

test("history rejects an invalid cursor", () => {
  const job = recovery();
  for (const count of [0, -1, 0.5, 8]) assert.throws(() => architectureFrame(job, count), RangeError);
});

const {storageSummary} = require("../../../web/js/architecture/storage.js");
const {architectureNodes} = require("../../../web/js/architecture/view.js");

test("submission is unavailable for running, historical and cancelled jobs", () => {
  const run = simulate("A-5", input);
  assert.equal(storageSummary(run.step()), null);
  assert.equal(storageSummary(run.cancel()), null);
  assert.equal(storageSummary(architectureFrame(recovery(), 6)), null);
});

test("repeating a matched submission changes neither counter nor the first receipt", () => {
  const run = simulate("A-6", input);
  run.step();
  run.stopFirst();
  const first = run.finish();
  assert.equal(architectureNodes(first)[2].tone, "accepted");
  assert.deepEqual(storageSummary(first), {available: true});
  for (let i = 0; i < 2; i++) {
    const job = run.replay();
    const result = storageSummary(job);
    assert.equal(result.batch_id, "B-002");
    assert.ok(result.unchanged);
    assert.deepEqual(result.rows.map(row => row.slice(1)), [[1, 1], [2, 2]]);
    assert.equal(architectureNodes(job)[2].tone, "duplicate");
    assert.deepEqual(job.matches, first.matches);
    const frame = architectureFrame(job, job.events.length);
    assert.equal(frame.completed_batches, 2);
    assert.equal(frame.match_count, 1);
  }
});

test("a successful comparison requires two unchanged counts and a duplicate response", () => {
  const run = simulate("A-7", input);
  run.finish();
  for (const field of ["matches", "completed_batches"]) {
    const job = run.replay();
    job.replay.after[field]++;
    assert.equal(storageSummary(job).unchanged, false);
  }
  const job = run.replay();
  job.replay.outcome = "conflict";
  assert.equal(storageSummary(job).unchanged, false);
});

test("a completed search without matches cannot repeat a submission", () => {
  const job = simulate("A-8", {...input, operators: 0}).finish();
  assert.deepEqual(storageSummary(job), {available: false});
});
