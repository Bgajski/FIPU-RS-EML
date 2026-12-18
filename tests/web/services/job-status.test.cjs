"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const validate = require("../../../web/js/services/job-status.js");

const id = "job-01";
const tolerance = 1e-6;
const completed = {
  job_id: id,
  status: "completed",
  total_candidates: 6,
  completed_candidates: 6,
  total_batches: 2,
  completed_batches: 2,
  matches: [{expression: "E(x,1)", max_abs_error: 0}]
};

test("a valid status update leaves the original job unchanged", () => {
  const job = structuredClone(completed);
  validate(job, id, tolerance);
  assert.deepEqual(job, completed);
  validate({...job, matches: []}, id, tolerance);
  validate({...job, status: "running", completed_candidates: 3, completed_batches: 1}, id, tolerance);
});

test("a different job or an unknown status cannot replace the current job", () => {
  assert.throws(() => validate(completed, "job-02", tolerance), /invalid_job/);
  for (const status of ["unknown", "toString"]) {
    assert.throws(() => validate({...completed, status}, id, tolerance), /invalid_job/);
  }
});

test("progress must stay within both totals and completion requires both counts", () => {
  for (const change of [
    {completed_candidates: 7}, {completed_batches: 3}, {total_candidates: -1}, {completed_batches: 1.5}
  ]) {
    assert.throws(() => validate({...completed, ...change}, id, tolerance), /invalid_progress/);
  }
  for (const change of [{completed_candidates: 5}, {completed_batches: 1}, {matches: null}]) {
    assert.throws(() => validate({...completed, ...change}, id, tolerance), /invalid_result/);
  }
});

test("each reported match needs an expression and a finite error strictly below tolerance", () => {
  const check = (error, expression = "E(x,1)") => {
    const matches = [...completed.matches, {expression, max_abs_error: error}];
    validate({...completed, matches}, id, tolerance);
  };
  check(tolerance / 2);
  assert.throws(() => check(0, ""), /invalid_result/);
  for (const error of [-1, NaN, Infinity, tolerance, tolerance * 2]) {
    assert.throws(() => check(error), /invalid_result/);
  }
});
