"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../web/js/local-engine.js");
const {checkInput} = require("../web/js/search-input.js");
const createClient = require("../web/js/services/local-client.js");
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

const sampleValues = require("../web/js/analysis/sample-table.js");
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

test("the search page loads the analysis scripts and contains their display elements", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const web = path.join(__dirname, "..", "web");
  const html = fs.readFileSync(path.join(web, "index.html"), "utf8");
  const sources = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
    .map(match => match[1]);

  for (const file of ["candidates.js", "svg.js", "tree.js", "sample-table.js"]) {
    const src = "js/analysis/" + file;
    assert.ok(fs.existsSync(path.join(web, src)), "Missing file: " + src);
    assert.equal(sources.filter(item => item === src).length, 1, "Load once: " + src);
  }

  const ids = [...html.matchAll(/\sid=["']([^"']+)["']/gi)].map(match => match[1]);
  for (const id of ["candidate-rows", "point-picker", "expression-tree", "calculation",
                    "verdict", "sample-list", "point-rows"]) {
    assert.equal(ids.filter(value => value === id).length, 1, "Expected one #" + id);
  }
});
