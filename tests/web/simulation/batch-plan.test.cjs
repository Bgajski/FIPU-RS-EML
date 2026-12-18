"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const planBatches = require("../../../web/js/simulation/batch-plan.js");
const compareWorkers = require("../../../web/js/performance/workers.js");

test("recommendations match all 660 independent runs, including every manually pinned pool", () => {
  for (const k of [0, 1, 2]) {
    const trials = [];
    for (let size = 1; size <= 22; size++) {
      for (const {workers, ticks, batches} of compareWorkers(k, size)) {
        trials.push({workers, batch_size: size, ticks, batches});
      }
    }
    trials.sort((a,b) => a.ticks - b.ticks || a.workers - b.workers ||
      a.batches - b.batches || a.batch_size - b.batch_size);
    assert.deepEqual(planBatches(k), trials[0]);
    for (let workers = 1; workers <= 10; workers++) {
      assert.deepEqual(planBatches(k, workers), trials.find(row => row.workers === workers));
    }
  }
});

test("a larger batch can win for a manually selected worker", () => {
  assert.deepEqual(planBatches(2), {workers: 8, batch_size: 3, batches: 8, ticks: 5});
  assert.deepEqual(planBatches(2, 1), {workers: 1, batch_size: 22, batches: 1, ticks: 24});
  assert.equal(planBatches(1, 2).batch_size, 3);
  assert.equal(planBatches(1).batch_size, 1);
});

test("offline auto sizing never attempts a large theoretical search", () => {
  for (const bad of [0, 11, 1.5, "2", NaN]) assert.throws(() => planBatches(1,bad), /worker_count/);
  assert.throws(() => planBatches(7), /operator_limit/);
});
