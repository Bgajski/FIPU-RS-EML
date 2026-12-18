"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const searches = require("../../fixtures/search-cases.json");
const workers = require("../../fixtures/worker-cases.json");
const references = require("../../../web/data/references.json");
const {buildScenarios, scenarioState} = require("../../../web/js/catalog/scenarios.js");
const plan = require("../../../web/js/search/rules.js");
const simulate = require("../../../web/js/simulation/run.js");
const ui = require("../../../web/js/i18n/language.js");

const limits = {operators: 2, points: 101};
const logPreset = references.find(item => item.syntax === "ln(x)").preset;
const cases = [...searches, ...workers].map(item => {
  const {input, execution} = searches.find(row => row.id === (item.search_case || item.id));
  return {id: item.id, number: item.lab_example, input, execution};
}).sort((a, b) => a.number.localeCompare(b.number));
const examples = buildScenarios(cases, logPreset, true);
const byNumber = number => examples.find(item => item.number === number);

test("only the three deliberate errors get a correction, leaving the lab inputs unchanged", () => {
  const corrections = {
    "08": ["from_must_be_less_than_to", {to: 2}],
    "09": ["undefined_reference", {from: 0.5}],
    "10": ["non_finite_reference", {to: 709.5}]
  };
  for (const example of examples.filter(item => item.input)) {
    const {number, input, recommended, execution} = example;
    const [error, change] = corrections[number] || [];
    assert.equal(plan(input, limits, true).error, error, number);
    assert.deepEqual(recommended, {...input, ...change}, number);
    assert.equal(scenarioState(example, input, execution), "original");
    assert.equal(scenarioState(example, recommended, execution), change ? "corrected" : "original");
    assert.notEqual(input, recommended);
  }
  assert.deepEqual(plan(byNumber("08").recommended, limits, true).samples.map(p => p.x),
    [1, 1.25, 1.5, 1.75, 2]);
  assert.ok(plan(byNumber("09").recommended, limits, true).samples.every(p => p.x > 0));
  assert.equal(Number.isFinite(Math.exp(byNumber("10").recommended.to)), true);
  assert.equal(Number.isFinite(Math.exp(byNumber("10").input.to)), false);
});

test("each recommended search runs with the intended virtual worker and batch settings", () => {
  const exp = ["E(x,1)"];
  const nested = ["E(E(x,1),1)"];
  const expected = [exp, nested, ["x"], ["1"], exp, [], ["x", "1"], exp, [],
    ["E(x,x)", "E(x,1)"], ["x"], exp, nested, []];
  for (const [index, matches] of expected.entries()) {
    const {number, execution, recommended} = examples[index];
    const input = {...recommended, batch_size: execution.batch_size};
    assert.equal(plan(input, limits, true).error, undefined, number);
    const job = simulate(number, input, execution.workers).finish();
    assert.equal(job.status, "completed", number);
    assert.deepEqual(job.matches.map(item => item.expression), matches, number);
    assert.equal(job.completed_batches, Math.ceil(job.total_candidates / execution.batch_size), number);
  }
});

test("the sampling and strict tolerance examples retain independent presets", () => {
  const preset = n => byNumber(n).recommended;
  assert.deepEqual({...preset("03"), points: 3}, preset("06"));
  assert.equal(preset("03").points, 2);
  assert.deepEqual({...preset("04"), tolerance: 1.00001}, preset("07"));
  assert.equal(preset("04").tolerance, 1);
  assert.equal(preset("09").operators, 1);
  assert.equal(preset("14").operators, 2);
});

test("editing the sample or the worker pool invalidates the outcome, not the recommendation", () => {
  const example = byNumber("05");
  const {input, execution} = example;
  for (const change of [{points: 3}, {operators: 2}, {from: 0}, {to: NaN}, {tolerance: 1}]) {
    assert.equal(scenarioState(example, {...input, ...change}, execution), "custom");
  }
  for (const change of [{workers: 1}, {batch_size: 4}]) {
    assert.equal(scenarioState(example, input, {...execution, ...change}), "custom");
  }
  assert.equal(scenarioState(example, {...input, reference: "x"}, execution), "inactive");
  assert.equal(scenarioState(example, input, null), "inactive");
});

test("both languages include the correction, preview and follow-up for each invalid input", () => {
  for (const language of ["en", "hr"]) {
    ui.change(language);
    for (const {id, correction} of examples.filter(item => item.correction)) {
      const value = ui.decimal(correction.value);
      assert.ok(ui.t("preview." + id));
      assert.ok(ui.t("guide." + id, value).includes(value));
      assert.ok(ui.t("corrected." + id));
      assert.ok(ui.t("correctEndpoint", ui.t(correction.field), value).includes(value));
    }
  }
});

test("the large example is chart-only and has no runnable preset", () => {
  assert.equal(examples.length, 15);
  assert.equal(buildScenarios(cases, logPreset, false).length, 14);
  const example = byNumber("15");
  assert.equal(scenarioState(example), "estimate");
  assert.equal(example.recommended, undefined);
  assert.deepEqual(example.estimate, {operators: 7, points: 101, batch_size: 500});
});
