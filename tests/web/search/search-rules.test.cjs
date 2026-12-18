"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const planSearch = require("../../../web/js/search/rules.js");
const references = require("../../../web/data/references.json");
const cases = require("../../fixtures/search-cases.json");
const engine = require("../../../web/js/search/local-engine.js");
const {checkInput} = require("../../../web/js/search/input.js");

const limits = {operators: 2, points: 101};
function plan(reference, changes = {}) {
  const {preset} = references.find(item => item.syntax === reference);
  return planSearch({reference, ...preset, ...changes}, limits, true);
}

test("all recommended inputs are legal and their minimum agrees with the local search", () => {
  for (const {syntax: reference, preset} of references) {
    const input = {reference, ...preset, batch_size: 3};
    const {samples} = checkInput(input, limits);
    const first = [0, 1, 2].find(operators => {
      const job = engine.createRun("control", {...input, operators}, samples);
      while (job.snapshot().status !== "completed") job.advanceBatch();
      return job.snapshot().matches.length > 0;
    });
    const result = plan(reference);
    assert.ok(!result.error, reference);
    assert.equal(result.minimum, first ?? 0, reference);
    assert.equal(result.noMatch, first === undefined, reference);
    assert.ok(Number.isFinite(result.best));
  }
});

test("operator floors change with the sample and tolerance, and never reduce a valid higher cap", () => {
  assert.equal(plan("x").minimum, 0);
  assert.equal(plan("1").minimum, 0);
  assert.equal(plan("exp(x)").minimum, 1);
  assert.equal(plan("exp(x)", {operators: 0}).error, "too_few_operators");
  assert.equal(plan("exp(x)", {operators: 2}).error, undefined);
  const low = plan("exp(exp(x))", {operators: 1});
  assert.equal(low.minimum, 2);
  assert.equal(low.error, "too_few_operators");
  assert.ok(low.best > 1e-6);
  assert.equal(plan("exp(exp(x))", {operators: 0, tolerance: 20}).minimum, 0);
  assert.equal(plan("exp(exp(x))", {operators: 1, from: -21, to: -20}).minimum, 0);
});

test("invalid counts stay invalid and the original request remains unchanged", () => {
  for (const points of [0, 1, -3, 1.5, 102, Infinity, NaN]) {
    assert.equal(plan("x", {points}).error, "invalid_points");
  }
  for (const points of [2, 101]) assert.equal(plan("x", {points}).samples.length, points);
  for (const operators of [-1, 0.1, 3, 99, NaN, Infinity]) {
    const result = plan("exp(exp(x))", {operators});
    assert.equal(result.error, "invalid_operators");
    assert.equal(result.minimum, 2);
  }
  const input = Object.freeze({...cases[0].input, points: 1});
  assert.equal(planSearch(input, limits, true).error, "invalid_points");
  assert.equal(input.points, 1);
});

test("using a tiny or zero tolerance cannot bypass strict comparison", () => {
  const difference = Math.exp(1) - 1;
  const exact = plan("exp(x)", {from: 0, to: 1, points: 2, tolerance: difference, operators: 0});
  assert.equal(exact.best, difference);
  assert.equal(exact.minimum, 1);
  assert.equal(exact.error, "too_few_operators");
  const above = plan("exp(x)", {from: 0, to: 1, points: 2, tolerance: difference + 1e-12, operators: 0});
  assert.equal(above.minimum, 0);
  assert.equal(above.allPass, true);
  assert.equal(plan("x", {tolerance: 0}).error, "invalid_tolerance");
  assert.equal(plan("x", {tolerance: Number.MIN_VALUE}).best, 0);
});

test("the interactive form checks unsampled poles without changing sample-only evaluation", () => {
  const input = {reference: "1/x", from: -1, to: 1, points: 2, operators: 1, tolerance: 1e-6};
  assert.equal(checkInput(input, limits).samples.length, 2);
  assert.equal(planSearch(input, limits, true).error, "zero_in_interval");
  assert.equal(plan("1/x", {from: -2, to: -1}).error, undefined);
  for (const [from, to] of [[1, 2], [-2, -1], [0, 2 * Math.PI], [3, 6]]) {
    assert.equal(plan("tan(x)", {from, to, points: 2}).error, "tangent_pole");
  }
  assert.equal(plan("tan(x)", {from: 2, to: 4}).error, undefined);
  assert.equal(plan("tan(x)", {from: 0, to: Math.PI / 2}).error, "undefined_reference");
});

test("no-match studies and two-point counterexamples remain runnable", () => {
  const a = plan("x^2", {operators: 0, points: 2});
  const b = plan("x^2", {operators: 0, points: 3});
  assert.equal(a.best, 0);
  assert.equal(a.noMatch, false);
  assert.equal(b.best, 0.25);
  assert.equal(b.noMatch, true);
  assert.equal(b.error, undefined);
  for (const example of cases) {
    const result = planSearch(example.input, limits, true);
    assert.equal(result.error, example.expected.reason, example.id);
  }
});

test("remote jobs and larger limits skip local enumeration but retain input checks", () => {
  const input = {...cases[0].input, operators: 0};
  assert.equal(planSearch(input, limits, false).minimum, 0);
  assert.equal(planSearch(input, limits, false).best, undefined);
  assert.equal(planSearch(input, {operators: 10, points: 101}, true).best, undefined);
  assert.equal(planSearch({...input, points: 1}, limits, false).error, "invalid_points");
});
