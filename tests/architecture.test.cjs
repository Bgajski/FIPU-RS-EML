"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const layout = require("../web/js/architecture/map.js");
const {architecturePlan} = require("../web/js/architecture/view.js");

test("the architecture tab loads its own scripts after the SVG helper", () => {
  const html = fs.readFileSync(path.join(__dirname, "../web/index.html"), "utf8");
  for (const part of ['href="#architecture"', 'id="architecture"', 'id="arch-map"', 'href="css/architecture.css"']) {
    assert.equal(html.split(part).length, 2, part);
  }
  let previous = -1;
  for (const file of ["analysis/svg", "architecture/map", "architecture/view", "app"]) {
    const index = html.indexOf('src="js/' + file + '.js"');
    assert.ok(index > previous);
    previous = index;
  }
});

test("one to three workers fit the diagram beside the coordinator and planned store", () => {
  for (const count of [1, 2, 3]) {
    const nodes = layout(count);
    const plan = architecturePlan(count);
    assert.deepEqual(nodes.slice(0, 3).map(n => n.id), ["browser", "coordinator", "storage"]);
    assert.equal(nodes.length, 3 + count);
    assert.equal(plan.length, nodes.length);
    assert.equal(plan[2].name, "SQLite");
    assert.equal(new Set(nodes.slice(3).map(n => n.y)).size, count);
    for (const n of nodes) {
      assert.ok(n.x >= n.width / 2 && n.x + n.width / 2 <= 660);
      assert.ok(n.y >= 41 && n.y + 41 <= 300);
    }
  }
  for (const count of [0, 4, 1.5]) assert.throws(() => layout(count), RangeError);
});

const {architectureNodes} = require("../web/js/architecture/view.js");
const simulate = require("../web/js/simulation/run.js");
const input = {reference: "exp(x)", from: -1, to: 1, points: 5, operators: 1, tolerance: 1e-6, batch_size: 3};

test("a snapshot gives exactly one node per worker and only busy links have a batch", () => {
  for (const n of [1, 2, 3]) {
    const job = simulate("S-001", input, n).step();
    const nodes = architectureNodes(job);
    assert.equal(nodes.length, 3 + n);
    assert.deepEqual(nodes.slice(3).map(w => w.batch), ["B-001", "B-002", ""].slice(0, n));
    assert.equal(nodes[2].detail, "Paketi 0 / 2");
    assert.equal(nodes[0].detail, "S-001");
  }
});

test("drawing nodes leaves the current job untouched, including a partial batch", () => {
  const run = simulate("S-002", {...input, batch_size: 4});
  run.step();
  const job = run.step();
  assert.equal(architectureNodes(job)[4].detail, "Provjereno 1 / 2");
  assert.deepEqual(job, run.snapshot());
  assert.equal(architectureNodes(run.finish())[2].detail, "Paketi 2 / 2");
});

test("a stopped worker loses its link even before the lease expires", () => {
  const run = simulate("S-003", input);
  run.step();
  const job = run.stopFirst();
  assert.equal(job.batches[0].status, "assigned");
  assert.equal(architectureNodes(job)[3].tone, "offline");
  assert.equal(architectureNodes(job)[3].batch, "");
});

const {batchTrace} = require("../web/js/architecture/trace.js");

test("a trace keeps the right batch and a pending batch starts with no events", () => {
  const run = simulate("T-1", input, 1);
  const start = run.step();
  assert.deepEqual(batchTrace(start, "B-002").events, []);
  assert.throws(() => batchTrace(start, "B-003"), RangeError);
  const trace = batchTrace(run.finish(), "B-002");
  assert.deepEqual(trace.events.map(e => e.type), ["claimed", "completed"]);
  assert.ok(trace.events.every(e => e.batch_id === "B-002"));
});

test("cancel applies only to unfinished batches", () => {
  const run = simulate("T-2", input, 1);
  for (let i = 0; i < 6; i++) run.step();
  const job = run.cancel();
  assert.equal(batchTrace(job, "B-001").events.at(-1).type, "completed");
  assert.equal(batchTrace(job, "B-002").events.at(-1).type, "cancelled");
});

test("equal batch IDs from two jobs never share a trace", () => {
  const run = simulate("T-3", input);
  run.step();
  run.stopFirst();
  const next = simulate("T-4", input);
  assert.equal(batchTrace(run.finish(), "B-001").events.length, 5);
  assert.equal(batchTrace(next.step(), "B-001").events.length, 1);
});
