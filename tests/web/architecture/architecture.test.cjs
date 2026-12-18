"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const layout = require("../../../web/js/architecture/map.js");
const {architecturePlan} = require("../../../web/js/architecture/view.js");

test("the architecture tab loads its own scripts after the SVG helper", () => {
  const html = fs.readFileSync(path.join(__dirname, "../../../web/index.html"), "utf8");
  for (const part of ['href="#architecture"', 'id="architecture"', 'id="arch-map"', 'href="css/architecture.css"']) {
    assert.equal(html.split(part).length, 2, part);
  }
  let previous = -1;
  for (const file of ["shared/svg", "architecture/map", "architecture/view", "app"]) {
    const index = html.indexOf('src="js/' + file + '.js"');
    assert.ok(index > previous);
    previous = index;
  }
});

test("all ten worker slots stay in place and fit without overlap", () => {
  const full = layout(10);
  assert.deepEqual(full.slice(0, 3).map(n => n.id), ["browser", "coordinator", "storage"]);
  assert.equal(full.length, 13);
  for (let count = 1; count <= 10; count++) {
    assert.deepEqual(layout(count), full);
    const plan = architecturePlan(count);
    assert.equal(plan.length, full.length);
    assert.equal(plan[2].name, "SQLite");
    assert.equal(plan.filter(w => w.tone === "ready").length, count);
    assert.equal(plan.filter(w => w.tone === "unused").length, 10 - count);
  }
  for (const [i, node] of full.entries()) {
    if (i >= 3) assert.equal(node.id, "worker-" + (i - 2));
    assert.ok(node.x >= node.width / 2 && node.x + node.width / 2 <= 720);
    assert.ok(node.y >= node.height / 2 && node.y + node.height / 2 <= 410);
    for (const other of full.slice(i + 1)) {
      assert.ok(Math.abs(node.x - other.x) >= (node.width + other.width) / 2 ||
        Math.abs(node.y - other.y) >= (node.height + other.height) / 2);
    }
  }
  for (const count of [0, 11, 1.5]) assert.throws(() => layout(count), RangeError);
});

const {architectureNodes} = require("../../../web/js/architecture/view.js");
const simulate = require("../../../web/js/simulation/run.js");
const input = {reference: "exp(x)", from: -1, to: 1, points: 5, operators: 1, tolerance: 1e-6, batch_size: 3};

test("included, busy and unused workers are counted separately for each pool size", () => {
  for (let n = 1; n <= 10; n++) {
    const job = simulate("S-001", input, n).step();
    const nodes = architectureNodes(job);
    assert.equal(job.workers.length, n);
    assert.equal(nodes.length, 13);
    const workers = nodes.slice(3);
    assert.deepEqual(workers.filter(w => w.batch).map(w => w.batch), ["B-001", "B-002"].slice(0, n));
    assert.equal(workers.filter(w => w.tone === "idle").length, Math.max(0, n - 2));
    assert.ok(workers.slice(n).every(w => w.tone === "unused" && w.batch === ""));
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

const {batchTrace} = require("../../../web/js/architecture/trace.js");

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

const {explainAssignment} = require("../../../web/js/architecture/trace.js");

test("the selected batch waits for expiry and stays queued until the other worker is free", () => {
  const run = simulate("R-1", input);
  run.step();
  const stopped = batchTrace(run.stopFirst(), "B-001");
  assert.ok(stopped.waiting);
  assert.match(explainAssignment(stopped), /koraka 3/);
  run.step();
  const expired = batchTrace(run.step(), "B-001");
  assert.equal(expired.batch.status, "queued");
  assert.equal(expired.waiting, false);
  assert.match(explainAssignment(expired), /istekla/);
  run.step();
  run.step();
  const next = batchTrace(run.step(), "B-001");
  assert.equal(next.batch.worker_id, "worker-2");
  assert.match(explainAssignment(next), /R2 obrađuje/);
  const end = batchTrace(run.finish(), "B-001");
  assert.equal(end.batch.attempt, 2);
  assert.deepEqual(end.events.map(e => e.tick), [1, 1, 3, 6, 10]);
  assert.match(explainAssignment(end), /R2 je dovršio/);
});

test("expiry follows the last heartbeat and the attempt can move to worker 3", () => {
  const run = simulate("R-2", input, 3);
  run.step();
  run.step();
  const lost = run.stopFirst();
  assert.match(explainAssignment(batchTrace(lost, "B-001")), /koraka 4/);
  const done = run.finish();
  assert.match(explainAssignment(batchTrace(done, "B-001")), /R3 je dovršio/);
  assert.equal(done.completed_candidates, 6);
});

test("cancelling while waiting ends the recovery path", () => {
  const run = simulate("R-3", input);
  run.step();
  run.stopFirst();
  const trace = batchTrace(run.cancel(), "B-001");
  assert.equal(trace.waiting, false);
  assert.equal(trace.events.at(-1).type, "cancelled");
  assert.match(explainAssignment(trace), /otkazan/);
});
