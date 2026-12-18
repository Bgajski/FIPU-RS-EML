"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const planWorkers = require("../../../web/js/simulation/worker-plan.js");
const compareWorkers = require("../../../web/js/performance/workers.js");
const simulate = require("../../../web/js/simulation/run.js");
const {buildScenarios} = require("../../../web/js/catalog/scenarios.js");
const references = require("../../../web/data/references.json");
const searches = require("../../fixtures/search-cases.json");
const failures = require("../../fixtures/worker-cases.json");

test("all 660 combinations agree with the actual simulation and break ties by worker count", () => {
  for (let k = 0; k <= 2; k++) {
    for (let size = 1; size <= 22; size++) {
      const plan = planWorkers(k, size);
      const trials = compareWorkers(k, size);
      const durations = trials.map(row => row.ticks);
      assert.equal(trials.length, 10);
      assert.deepEqual(plan.steps, durations, "k=" + k + ", batch size=" + size);
      assert.equal(plan.candidates, trials[0].candidates);
      assert.equal(plan.batches, trials[0].batches);
      assert.equal(plan.minimum, Math.min(...durations));
      assert.equal(plan.workers, 1 + durations.indexOf(plan.minimum));
      assert.ok(plan.workers <= Math.min(plan.batches, simulate.capacity));
      for (const trial of trials) assert.deepEqual(trial.matches, trials[0].matches);
    }
  }
});

test("22 one-candidate batches take nine ticks with 8, 9 or 10 workers", () => {
  const plan = planWorkers(2, 1);
  assert.deepEqual(plan.steps, [66, 33, 24, 18, 15, 12, 12, 9, 9, 9]);
  assert.equal(plan.workers, 8);
  assert.equal(planWorkers(2, 4).workers, 6);
  assert.equal(planWorkers(2, 22).workers, 1);
  assert.equal(planWorkers(0, 3).workers, 1);
  assert.equal(planWorkers(0, 1).workers, 2);
});

test("the planner accepts only inputs the offline scheduling model can handle", () => {
  for (const k of [-1, 0.1, 3, NaN, "1"]) assert.throws(() => planWorkers(k, 1), RangeError);
  for (const size of [0, -1, 1.5, 23, Infinity, "3"]) assert.throws(() => planWorkers(1, size), RangeError);
});

test("all 14 corrected presets agree with independent trials, preserving original lab inputs", () => {
  const cases = [...searches, ...failures].map(item => {
    const source = searches.find(row => row.id === (item.search_case || item.id));
    return {id: item.id, number: item.lab_example, input: source.input, execution: source.execution};
  }).sort((a, b) => a.number.localeCompare(b.number));
  const before = structuredClone(cases);
  const preset = references.find(item => item.syntax === "ln(x)").preset;
  const examples = buildScenarios(cases, preset, true);
  assert.deepEqual(examples.slice(0, 14).map(item => item.execution.workers),
    [2, 8, 1, 1, 2, 1, 1, 2, 2, 2, 2, 2, 8, 8]);
  assert.equal(examples[14].plan, undefined);
  for (const [i, example] of examples.slice(0, 14).entries()) {
    const {recommended, execution, plan} = example;
    // Case 14 is created by the UI and uses the default batch size.
    assert.equal(execution.batch_size, example.number === "14" ? 3 : cases[i].execution.batch_size);
    const trials = compareWorkers(recommended.operators, execution.batch_size, recommended);
    assert.deepEqual(plan.steps, trials.map(row => row.ticks));
    for (const row of trials) {
      assert.deepEqual(row.matches, trials[0].matches);
      assert.equal(row.points.at(-1).completed, plan.candidates);
    }
  }
  assert.deepEqual(cases, before);
});

test("choosing a pool for each function keeps the reference catalogue independent of execution", () => {
  const totals = new Map();
  for (const {preset} of references) {
    const workers = planWorkers(preset.operators, 3).workers;
    assert.equal(workers, [1, 2, 8][preset.operators]);
    totals.set(workers, (totals.get(workers) || 0) + 1);
    assert.ok(!Object.hasOwn(preset, "workers"));
  }
  assert.deepEqual(Object.fromEntries(totals), {1: 2, 2: 4, 8: 17});
});
