"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../../../web/js/search/local-engine.js");
const {checkInput} = require("../../../web/js/search/input.js");
const createClient = require("../../../web/js/services/local-client.js");
const input = {reference:"exp(x)", from:-1, to:1, points:5, operators:1, tolerance:1e-6, batch_size:3};
const samples = checkInput(input, {operators:2, points:101}).samples;

test("six ordered candidates give three misses, two invalid trees and one match", () => {
  const run = engine.createRun("example", input, samples);
  run.advanceBatch();
  run.advanceBatch();
  const data = run.analysis();
  assert.deepEqual(data.entries.map(row => row.tree.expression), ["x","1","E(x,x)","E(x,1)","E(1,x)","E(1,1)"]);
  assert.deepEqual(data.entries.map(row => row.status), ["outside","outside","domain","match","domain","outside"]);
  assert.equal(data.entries[3].maximum, 0);
  data.entries[0].status = "match";
  assert.equal(run.analysis().entries[0].status, "outside");
  assert.throws(() => engine.generate(3), RangeError);
});

test("the two children of E keep their order and invalid branches propagate", () => {
  const trees = engine.generate(2);
  assert.equal(trees.length, 22);
  const nested = trees.find(tree => tree.expression === "E(E(x,1),1)");
  assert.equal(nested.left.expression, "E(x,1)");
  assert.equal(nested.right.expression, "1");
  assert.equal(engine.evaluate(nested, 0).value, Math.E);
  assert.equal(engine.evaluate(trees[4], -1).reason, "domain");
  assert.equal(engine.evaluate(trees[3], 710).reason, "overflow");
});

const sampleValues = require("../../../web/js/analysis/sample-table.js");
test("all rows remain inspectable after an early rejection", () => {
  const invalid = sampleValues(engine.generate(1)[4], samples);
  assert.equal(invalid[0].value, null);
  assert.equal(invalid[0].error, null);
  assert.equal(invalid[4].error, 0);
  const square = [{x:0, y:0}, {x:0.5, y:0.25}, {x:1, y:1}];
  const x = engine.generate(0)[0];
  assert.deepEqual(sampleValues(x, square).map(row => row.error), [0,0.25,0]);
  assert.equal(engine.inspect(x, square, 0.25).status, "outside");
});

const samplePath = require("../../../web/js/analysis/comparison.js");
test("a missing point breaks the plot instead of joining unrelated samples", () => {
  const same = n => n;
  assert.equal(samplePath([1, 2, null, 3], same, same), "M0 1L1 2M3 3");
  assert.equal(samplePath([null, null], same, same), "");
});

const countTrees = require("../../../web/js/planning/growth.js");
test("theoretical growth agrees with small searches and does not allocate large trees", () => {
  const rows = countTrees(8);
  for (const k of [0,1,2]) assert.equal(rows[k].total, engine.generate(k).length);
  assert.equal(rows[2].exact, 16);
  assert.equal(rows[7].total, 129958);
  assert.equal(rows[8].total, 862118);
  assert.equal(rows[7].total * 100, 12995800);
});

test("one manual step inspects one tree, publishing matches only at a batch boundary", async () => {
  const client = createClient(checkInput);
  const session = client.startSteps(input);
  const first = session.next();
  assert.equal(first.status, "running");
  assert.equal(first.completed_candidates, 0);
  assert.throws(() => client.startSteps(input), /job_in_progress/);
  assert.deepEqual(await client.getJob(first.job_id), first);
  const state = client.getAnalysis(first.job_id);
  assert.equal(state.cursor, 1);
  assert.equal(state.entries.filter(row => row.status === "pending").length, 5);
  assert.equal(session.next().completed_batches, 0);
  assert.equal(session.next().completed_candidates, 3);
  assert.deepEqual(session.next().matches, []);
  assert.equal(client.getAnalysis(first.job_id).entries[3].status, "match");
  assert.equal(session.next().completed_batches, 1);
  const end = session.next();
  assert.equal(end.completed_batches, 2);
  assert.equal(end.status, "completed");
  assert.deepEqual(end.matches, [{expression:"E(x,1)", max_abs_error:0}]);
  assert.deepEqual(session.finish(), end);
  assert.deepEqual(session.next(), end);
  assert.deepEqual(session.cancel(), end);
});

test("cancel blocks further steps and releases the client for a fresh search", () => {
  const client = createClient(checkInput);
  const session = client.startSteps(input);
  session.next();
  const stopped = session.cancel();
  assert.equal(stopped.status, "cancelled");
  assert.deepEqual(session.next(), stopped);
  assert.deepEqual(session.finish(), stopped);
  const end = client.startSteps({...input, operators:0}).finish();
  assert.equal(end.completed_batches, 1);
  assert.equal(end.completed_candidates, 2);
  assert.equal(end.status, "completed");
  assert.notEqual(stopped.job_id, end.job_id);
});

test("completing a partial batch gives the same result as an automatic search", async () => {
  const client = createClient(checkInput);
  const query = {...input, reference:"exp(exp(x))", operators:2, points:101};
  const session = client.startSteps(query);
  session.next();
  const manual = session.finish();
  assert.equal(manual.completed_candidates, 22);
  assert.equal(manual.completed_batches, 8);
  assert.equal(manual.matches[0].expression, "E(E(x,1),1)");
  const {job_id} = await client.createJob(query);
  for (let attempt = 0; attempt < 100; attempt++) {
    const automatic = await client.getJob(job_id);
    if (automatic.status === "completed") {
      assert.deepEqual(automatic, {...manual, job_id});
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail("Automatic search did not finish");
});

test("the search page loads the analysis scripts and contains their display elements", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const web = path.join(__dirname, "../../../web");
  const html = fs.readFileSync(path.join(web, "index.html"), "utf8");
  const sources = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
    .map(match => match[1]);

  for (const src of [
    "js/analysis/candidates.js", "js/shared/svg.js", "js/analysis/tree.js", "js/analysis/sample-table.js"
  ]) {
    assert.ok(fs.existsSync(path.join(web, src)), "Missing file: " + src);
    assert.equal(sources.filter(item => item === src).length, 1, "Load once: " + src);
  }

  const ids = [...html.matchAll(/\sid=["']([^"']+)["']/gi)].map(match => match[1]);
  for (const id of ["candidate-rows", "point-picker", "expression-tree", "calculation",
                    "verdict", "sample-list", "point-rows"]) {
    assert.equal(ids.filter(value => value === id).length, 1, "Expected one #" + id);
  }
});
