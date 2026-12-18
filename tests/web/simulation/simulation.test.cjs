"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const createSimulation = require("../../../web/js/simulation/run.js");
const createCoordinator = require("../../../web/js/simulation/coordinator.js");
const searches = require("../../fixtures/search-cases.json");
const base = {...searches[0].input, batch_size: 3};
const start = (count = 2, options = {}) => createSimulation("job-1", {...base, ...options}, count);

test("two workers claim distinct batches, then publish only complete results", () => {
  const run = start();
  assert.equal(run.snapshot().status, "queued");
  assert.deepEqual(run.step().workers.map(w => w.batch_id), ["B-001", "B-002"]);
  for (let i = 0; i < 3; i++) assert.equal(run.step().completed_candidates, 0);
  const job = run.step();
  assert.equal(job.tick, 5);
  assert.equal(job.completed_candidates, 6);
  assert.equal(job.completed_batches, 2);
  assert.deepEqual(job.matches, [{expression:"E(x,1)", max_abs_error:0}]);
  assert.deepEqual(run.step(), job);
  assert.deepEqual(run.analysis().entries.map(e => e.status),
    ["outside", "outside", "domain", "match", "domain", "outside"]);
});

test("phase 1 fixtures give the same matches, validation errors and batch counts", () => {
  for (const {id, input, execution, expected} of searches) {
    const run = () => createSimulation(id, {...input, batch_size: execution.batch_size}, execution.workers);
    if (expected.reason) {
      assert.throws(run, {message: expected.reason});
    } else {
      const job = run().finish();
      assert.equal(job.status, "completed", id);
      assert.equal(job.completed_candidates, expected.candidates, id);
      assert.equal(job.completed_batches, expected.completed_batches, id);
      assert.deepEqual(job.matches, expected.matches, id);
    }
  }
});

test("a third worker waits for two batches, but can pull the third when size is two", () => {
  assert.equal(start(3).step().workers[2].batch_id, null);
  const run = start(3, {batch_size: 2});
  assert.equal(run.step().workers[2].batch_id, "B-003");
  assert.deepEqual(run.finish().matches, start(1).finish().matches);
});

test("invalid pool and batch sizes are rejected, snapshots are isolated", () => {
  for (const n of [0, -1, 1.5, 11, Infinity]) assert.throws(() => start(n));
  for (const n of [0, -1, 1.5, 23, Infinity]) assert.throws(() => start(2, {batch_size: n}));
  const run = start();
  run.step().events.length = 0;
  run.finish().matches.length = 0;
  assert.equal(run.snapshot().matches.length, 1);
  assert.equal(run.snapshot().events.length, 4);
});

test("unknown workers, incomplete responses and invalid errors do not commit", () => {
  const c = createCoordinator("A", base, ["worker-1"]);
  c.nextTick();
  assert.equal(c.pull("worker-9"), null);
  const claim = c.pull("worker-1");
  assert.equal(c.pull("worker-1"), null);
  assert.equal(c.submit({...claim, results: []}), "invalid");
  const row = {status:"match", focus:0, maximum:base.tolerance};
  assert.equal(c.submit({...claim, results:[row, row, row]}), "invalid");
  assert.equal(c.snapshot().completed_candidates, 0);
});

test("case 05 follows the same batch across expiry, recovery and completion", () => {
  const run = start();
  run.step();
  run.stopFirst();
  assert.equal(run.step().batches[0].status, "assigned");
  assert.equal(run.step().batches[0].status, "queued");
  const job = run.finish();
  assert.deepEqual(job.events.filter(e => e.batch_id === "B-001")
    .map(e => [e.tick, e.worker_id, e.attempt, e.type]), [
    [1, "worker-1", 1, "claimed"], [1, "worker-1", 1, "stopped"],
    [3, "worker-1", 1, "expired"], [6, "worker-2", 2, "reassigned"],
    [10, "worker-2", 2, "completed"]
  ]);
  assert.equal(job.completed_batches, 2);
  assert.deepEqual(job.matches, start().finish().matches);
});

test("expiry works without a stop message and rejects a late response", () => {
  const c = createCoordinator("A", base, ["worker-1","worker-2"]);
  c.nextTick();
  const original = c.pull("worker-1");
  c.nextTick();
  c.nextTick();
  const next = c.pull("worker-2");
  assert.equal(next.batch_id, original.batch_id);
  assert.equal(next.attempt, 2);
  assert.equal(c.submit(original), "stale");
  assert.equal(c.submit({...next, attempt:1}), "stale");
  assert.equal(c.submit({...next, job_id:"another"}), "stale");
  assert.equal(c.heartbeat(original), false);
  assert.equal(c.snapshot().completed_batches, 0);
});

test("no stop before pickup, after completion or with only one available worker", () => {
  const run = start(1);
  assert.equal(run.stopFirst().tick, 0);
  assert.deepEqual(run.step(), run.stopFirst());
  assert.deepEqual(run.finish(), run.stopFirst());
});

test("a partly checked batch is discarded and its replacement starts fresh", () => {
  const run = start(3, {batch_size: 4});
  run.step();
  run.step();
  run.step();
  run.stopFirst();
  const job = run.finish();
  assert.equal(job.completed_candidates, 6);
  assert.deepEqual(job.matches, start().finish().matches);
  assert.equal(job.events.filter(e => e.type === "expired").length, 1);
});

const scenarios = require("../../fixtures/worker-cases.json");
const replayCase = scenarios.find(s => s.id === "duplicate-submission").expected;

test("case 12 resends the matched B-002 without changing either stored count", () => {
  for (const withFailure of [false, true]) {
    const run = start();
    run.step();
    if (withFailure) run.stopFirst();
    run.finish();
    for (let i = 0; i < 3; i++) {
      const result = run.replay();
      assert.equal(result.replay.outcome, "duplicate");
      assert.equal(result.replay.batch_id, replayCase.matched_batch);
      assert.deepEqual(result.replay.before, replayCase.before);
      assert.deepEqual(result.replay.after, replayCase.after);
      assert.equal(result.events.at(-1).type, "duplicate");
      assert.equal(result.completed_candidates, 6);
    }
  }
});

test("case 13 cancels active work and a new session starts empty", () => {
  const run = start(2, {operators:2, reference:"exp(exp(x))"});
  run.step();
  const job = run.cancel();
  assert.equal(job.status, "cancelled");
  assert.ok(job.workers.every(w => !w.batch_id));
  assert.deepEqual(run.finish(), job);
  assert.deepEqual(run.step(), job);
  assert.deepEqual([job.completed_batches, job.matches.length], [0,0]);
  assert.equal(start().snapshot().events.length, 0);
});

test("a late report after cancellation cannot change an incomplete batch", () => {
  const c = createCoordinator("A",base,["worker-1"]);
  c.nextTick();
  const task = c.pull("worker-1");
  c.cancel();
  assert.equal(c.submit(task), "stale");
  assert.equal(c.pull("worker-1"), null);
  assert.equal(c.snapshot().completed_batches, 0);
});

test("a duplicate, a conflicting response and an old attempt are different", () => {
  const c = createCoordinator("A", {...base, reference:"x", batch_size:1}, ["worker-1"]);
  c.nextTick();
  const {job_id,batch_id,worker_id,attempt} = c.pull("worker-1");
  const request = {job_id,batch_id,worker_id,attempt,results:[{status:"match", focus:0, maximum:0}]};
  assert.equal(c.submit(request), "accepted");
  assert.equal(c.submit(request), "duplicate");
  assert.equal(c.submit({...request,attempt:7}), "stale");
  request.results[0].maximum = 0.0000001;
  assert.equal(c.submit(request), "conflict");
  assert.deepEqual(c.snapshot().matches,[{expression:"x",max_abs_error:0}]);
});

test("partial cancellation preserves committed batches and replay needs a match", () => {
  const run = start(1);
  for (let i = 0; i < 6; i++) run.step();
  assert.equal(run.cancel().completed_candidates, 3);
  assert.equal(run.snapshot().completed_batches, 1);
  const none = start(2, {reference:"x^2", from:0, to:1, points:3, operators:0});
  assert.deepEqual(none.finish(), none.replay());
});
