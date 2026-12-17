"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const estimate = require("../web/js/analysis/workload.js");
const engine = require("../web/js/local-engine.js");

test("one operator gives six expressions, thirty checks and seventy node visits", () => {
  const row = estimate(1, 5, 3)[1];
  assert.deepEqual(row, {k: 1, shapes: 1, exact: 4, total: 6, checks: 30, visits: 70, batches: 2, last: 3});
});

test("node counts match the actual small generator", () => {
  const count = tree => tree.left ? 1 + count(tree.left) + count(tree.right) : 1;
  for (const row of estimate(2, 5, 50)) {
    const trees = engine.generate(row.k);
    assert.equal(trees.reduce((n, tree) => n + count(tree), 0) * 5, row.visits);
    assert.equal(row.last, trees.length);
  }
});

test("Catalan shapes, work and partial batches match the planning examples", () => {
  const rows = estimate(10, 101, 500);
  assert.equal(rows[3].shapes, 5);
  assert.equal(rows[7].checks, 13125758);
  assert.equal(rows[7].visits, 192027462);
  assert.equal(rows[7].batches, 260);
  assert.equal(rows[7].last, 458);
  assert.equal(rows[8].total, 862118);
  assert.equal(rows[10].total, 40239014);
  assert.equal(rows[10].shapes, 16796);
});

test("invalid limits and inexact integer results are rejected", () => {
  for (const args of [[11,5,3],[-1,5,3],[2,1,1],[1,2,0],[1,5,1.1],[10,Number.MAX_SAFE_INTEGER,3]]) {
    assert.throws(() => estimate(...args), RangeError);
  }
});
