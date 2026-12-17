"use strict";

// This adapter owns the clock. Reading a job never changes its state.
function createSimulationClient(delay = 800) {
  const create = typeof module === "undefined" ? createSimulation : require("../simulation/run.js");
  const listeners = new Set();
  const limits = {operators: 2, points: 101};
  let run;
  let nextId = 1;
  let timer = null;

  function active(job) {
    return job.status === "running" || job.status === "queued";
  }

  function current() {
    if (!run) return null;
    const job = run.snapshot();
    return {...job, paused: active(job) && timer === null, simulated: true};
  }

  function publish() {
    const job = current();
    for (const draw of listeners) draw(structuredClone(job));
    return job;
  }

  function subscribe(draw) {
    listeners.add(draw);
    return () => listeners.delete(draw);
  }

  function pause() {
    clearTimeout(timer);
    timer = null;
  }

  function schedule() {
    if (!run || timer !== null || !active(current())) return;
    timer = setTimeout(() => {
      timer = null;
      run.step();
      schedule();
      publish();
    }, delay);
  }

  async function createJob(input, {manual = false} = {}) {
    if (run && active(current())) throw new Error("job_in_progress");
    const id = "S-" + String(nextId++).padStart(3, "0");
    run = create(id, input, 2);
    run.step();
    if (!manual) schedule();
    publish();
    return {job_id: id};
  }

  function find(id) {
    if (!run || current().job_id !== id) throw new Error("job_not_found");
    return run;
  }

  async function getJob(id) {
    find(id);
    return current();
  }

  function control(method) {
    if (!run) return null;
    pause();
    run[method]();
    return publish();
  }

  function toggle() {
    if (timer === null) schedule();
    else pause();
    return publish();
  }

  const actions = {
    step: () => control("step"), finish: () => control("finish"),
    stopFirst: () => control("stopFirst"), cancel: () => control("cancel"),
    replay: () => control("replay"), toggle
  };
  return {mode: "simulation", limits, createJob, getJob, subscribe, current,
    getAnalysis: id => find(id).analysis(), actions};
}

if (typeof module !== "undefined") module.exports = createSimulationClient;
