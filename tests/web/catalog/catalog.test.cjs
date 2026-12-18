"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const references = require("../../../web/data/references.json");
const buildCatalog = require("../../../scripts/web/build-catalog.cjs");
const {checkInput} = require("../../../web/js/search/input.js");
const createLocalClient = require("../../../web/js/services/local-client.js");
const simulate = require("../../../web/js/simulation/run.js");

const limits = {points: 101, operators: 2};
function sample(reference, from, to, points = 2) {
  return checkInput({reference, from, to, points, operators: 0, tolerance: 1e-6}, limits);
}

test("offline catalog matches the shared JSON and scenario fixtures", () => {
  const file = path.join(__dirname, "../../../web/js/catalog/data.js");
  assert.equal(fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n"), buildCatalog());
  assert.equal(references.length, 23);
  for (const key of ["syntax", "id"]) {
    assert.equal(new Set(references.map(entry => entry[key])).size, references.length);
  }
  assert.equal(new Set(references.map(entry => entry.category)).size, 7);
  for (const entry of references) assert.ok(entry.tex.length > 0);
});

test("each syntax selects the intended value at a common nontrivial point", () => {
  const expected = new Map([
    ["x", 0.5], ["-x", -0.5], ["2x", 1], ["x+1", 1.5], ["x^2", 0.25], ["x^3", 0.125],
    ["sqrt(x)", Math.SQRT1_2], ["1/x", 2], ["exp(x)", Math.sqrt(Math.E)], ["exp(-x)", 1 / Math.sqrt(Math.E)],
    ["exp(exp(x))", Math.exp(Math.sqrt(Math.E))], ["ln(x)", -Math.LN2], ["ln(1+x)", Math.log(1.5)],
    ["sin(x)", Math.sin(0.5)], ["cos(x)", Math.cos(0.5)], ["tan(x)", Math.tan(0.5)],
    ["exp(x)-ln(x)", Math.sqrt(Math.E) + Math.LN2], ["e-ln(x)", Math.E + Math.LN2],
    ["exp(x^2)", Math.E ** 0.25], ["0", 0], ["1", 1], ["e", Math.E], ["pi", Math.PI]
  ]);
  assert.equal(expected.size, references.length);
  for (const [syntax, value] of expected) {
    const y = sample(syntax, 0.5, 1).samples[0].y;
    assert.ok(Math.abs(y - value) < 1e-14, syntax);
  }
});

const expectedMatches = new Map([
  ["x", "x"], ["1", "1"], ["e", "E(1,1)"], ["exp(x)", "E(x,1)"],
  ["exp(exp(x))", "E(E(x,1),1)"], ["exp(x)-ln(x)", "E(x,x)"], ["e-ln(x)", "E(1,x)"],
  ["sin(x)", "x"], ["cos(x)", "1"], ["tan(x)", "x"], ["ln(1+x)", "x"]
]);

for (const {syntax, preset} of references) {
  test("recommended search agrees locally and with 1–10 virtual workers for " + syntax, () => {
    const input = {reference: syntax, ...preset, batch_size: 3};
    const {samples} = checkInput(input, limits);
    assert.equal(samples.length, preset.points);
    assert.ok(samples.every(point => Number.isFinite(point.y)));
    const local = createLocalClient(checkInput).startSteps(input).finish();
    const expected = expectedMatches.get(syntax);
    assert.deepEqual(local.matches.map(match => match.expression), expected ? [expected] : []);
    assert.equal(local.total_candidates, [2, 6, 22][preset.operators]);
    for (let count = 1; count <= simulate.capacity; count++) {
      const job = simulate("catalog", input, count).finish();
      assert.equal(job.status, "completed");
      assert.equal(job.completed_candidates, local.total_candidates);
      assert.deepEqual(job.matches, local.matches);
    }
  });
}

test("unsupported syntax and non-string references never select a function", () => {
  for (const syntax of ["", "Math.sin(x)", "x + 1", "sin(x)+1", "constructor",
    "__proto__", "alert(1)", "x;throw 1", "2*x", ["x"], {}, null, 1]) {
    assert.equal(sample(syntax, 0, 1).error, "unsupported_reference");
  }
});

test("the first invalid sample is reported, including interior points", () => {
  for (const [reference, x] of [["ln(x)", 0], ["ln(1+x)", -1], ["exp(x)-ln(x)", 0],
    ["e-ln(x)", -2], ["sqrt(x)", -0.1], ["tan(x)", Math.PI / 2]]) {
    const result = sample(reference, x, x + 1);
    assert.equal(result.error, "undefined_reference", reference);
    assert.equal(result.x, x);
  }
  const reciprocal = sample("1/x", -1, 1, 3);
  assert.equal(reciprocal.error, "undefined_reference");
  assert.equal(reciprocal.x, 0);
  assert.deepEqual(sample("1/x", -1, 1, 2).samples.map(point => point.y), [-1, 1]);
  assert.equal(sample("sqrt(x)", 0, 1).samples[0].y, 0);
  assert.ok(sample("tan(x)", 0, Math.PI / 2 - 1e-8).samples);
  assert.equal(sample("ln(1+x)", 1e-18, 1).samples[0].y, 1e-18);
});

test("overflow is distinct from a point outside the domain", () => {
  for (const [syntax, from, to] of [["exp(x)", 709, 710], ["exp(-x)", -710, -709],
    ["exp(exp(x))", 6, 7], ["exp(x^2)", 26, 27], ["1/x", Number.MIN_VALUE, 1],
    ["2x", 1, Number.MAX_VALUE], ["x^3", 1, 1e110]]) {
    assert.equal(sample(syntax, from, to).error, "non_finite_reference", syntax);
  }
});

test("the unrounded sampled error must be strictly below the tolerance", () => {
  const input = {reference: "sin(x)", from: -0.1, to: 0.1, points: 5, operators: 0,
    batch_size: 2, tolerance: 0.1 - Math.sin(0.1)};
  assert.deepEqual(simulate("boundary", input).finish().matches, []);
  const above = {...input, tolerance: input.tolerance + Number.EPSILON};
  assert.deepEqual(simulate("above", above).finish().matches, [{expression: "x", max_abs_error: input.tolerance}]);
});
