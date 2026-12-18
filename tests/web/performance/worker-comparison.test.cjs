"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const compare = require("../../../web/js/performance/workers.js");
const client = require("../../../web/js/services/simulation-client.js");
const examples = require("../../fixtures/search-cases.json");

test("two available batches keep the third worker idle", () => {
  const rows = compare(1, 3);
  assert.deepEqual(rows.map(row => row.ticks), [10, 5, 5, 5, 5, 5, 5, 5, 5, 5]);
  assert.deepEqual(rows[2].counts, [1, 1, 0]);
  assert.deepEqual(rows[2].points, [{tick: 0, completed: 0}, {tick: 5, completed: 6}]);
});

test("eight batches split across three workers as three, three and two", () => {
  const rows = compare(2, 3);
  assert.deepEqual(rows.map(row => row.ticks), [38, 20, 15, 10, 10, 10, 8, 5, 5, 5]);
  assert.deepEqual(rows[2].counts, [3, 3, 2]);
  assert.equal(rows[2].points.at(-1).completed, 22);
});

test("progress counts candidates, even when the last batch is shorter", () => {
  for (const k of [1, 2]) for (const size of [1, 2, 3, 6]) {
    const example = examples[k - 1];
    for (const row of compare(k, size)) {
      assert.deepEqual(row.matches, example.expected.matches);
      assert.equal(row.candidates, example.expected.candidates);
      assert.equal(row.batches, Math.ceil(row.candidates / size));
      assert.equal(row.points.at(-1).completed, row.candidates);
      row.points.slice(1).forEach(({tick, completed}, i) => {
        assert.ok(tick > row.points[i].tick && completed > row.points[i].completed);
      });
    }
  }
});

test("a comparison leaves the paused simulation and its history unchanged", async () => {
  const shared = client();
  await shared.createJob({...examples[0].input, batch_size: 3}, {manual: true});
  const before = shared.listJobs();
  compare(2, 3);
  assert.deepEqual(shared.listJobs(), before);
  assert.throws(() => compare(3, 3));
});
