"use strict";

function createLocalClient(validate) {
  const engine = typeof module === "undefined" ? localEngine : require("../search/local-engine.js");
  const limits = (typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits).offline;
  let active;
  let nextId = 1;

  function begin(input) {
    if (active && ["queued", "running"].includes(active.snapshot().status)) throw new Error("job_in_progress");
    const {samples, error} = validate(input, limits);
    if (error) throw new Error(error);
    if (!Number.isSafeInteger(input.batch_size) || input.batch_size < 1 ||
        input.batch_size > limits.batch_size) throw new Error("invalid_batch_size");
    active = engine.createRun("local-" + nextId++, {...input}, samples);
    return active;
  }

  function find(id) {
    if (!active || active.snapshot().job_id !== id) throw new Error("job_not_found");
    return active;
  }

  async function createJob(input) {
    const run = begin(input);
    function processBatch() {
      run.advanceBatch();
      if (run.snapshot().status === "running") setTimeout(processBatch, 0);
    }
    setTimeout(processBatch, 0);
    return {job_id: run.snapshot().job_id};
  }

  async function getJob(id) {
    return find(id).snapshot();
  }

  function getAnalysis(id) {
    return find(id).analysis();
  }

  // Manual sessions reuse the same state transitions as the automatic search.
  function startSteps(input) {
    const run = begin(input);

    function next() {
      run.advance();
      return run.snapshot();
    }

    function finish() {
      while (["queued", "running"].includes(run.snapshot().status)) run.advanceBatch();
      return run.snapshot();
    }

    function cancel() {
      run.cancel();
      return run.snapshot();
    }

    return {next, finish, cancel};
  }

  return {mode: "local", limits, createJob, getJob, getAnalysis, startSteps};
}

if (typeof module !== "undefined") module.exports = createLocalClient;
