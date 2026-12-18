"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const estimate = require("../../../web/js/planning/workload.js");
const engine = require("../../../web/js/search/local-engine.js");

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

const space = require("../../../web/js/planning/space.js");

test("the queue and the workers bound the number of resident nodes", () => {
  const row = estimate(7, 101, 500)[7];
  const models = [1,2,3].map(n => space(row, 500, n, 2));
  assert.deepEqual(models.map(m => m.active), [22500, 30000, 37500]);
  assert.equal(models[0].all, 1949370);
  assert.equal(models[0].one, 7500);
  assert.equal(models[0].depth, 8);
});

test("small searches cannot require more resident trees than they contain", () => {
  for (const row of estimate(10, 5, 500)) {
    const model = space(row, 500, 3, 5);
    assert.ok(model.one <= model.active && model.active <= model.all);
    if (row.total <= 500) assert.equal(model.one, model.all);
  }
  assert.equal(space(estimate(0, 5, 3)[0], 3, 1, 0).depth, 1);
});

test("an empty queue is allowed, an invalid pool or packet size is not", () => {
  const row = estimate(4, 5, 3)[4];
  assert.equal(space(row, 3, 2, 0).active, 54);
  assert.equal(space(row, 3, 10, 0).active, 270);
  for (const args of [[3,0,1],[3,11,0],[3,2,-1],[0,2,2]]) {
    assert.throws(() => space(row, ...args), RangeError);
  }
});
