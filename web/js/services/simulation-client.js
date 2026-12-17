"use strict";

// This adapter owns the clock. Reading a job never changes its state.
function createSimulationClient(delay = 800) {
  const create = typeof module === "undefined" ? createSimulation : require("../simulation/run.js");
  const listeners = new Set();
  const jobs = new Map();
  let options = {workers: 2, batch_size: 3};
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
    if (!job) return null;
    jobs.set(job.job_id, job);
    for (const draw of listeners) draw(structuredClone(job));
    return job;
  }

  function listJobs() {
    return structuredClone([...jobs.values()].reverse());
  }

  function settings() {
    return {...options};
  }

  function configure({workers, batch_size}) {
    if (run && active(current())) throw new Error("job_in_progress");
    if (!Number.isInteger(workers) || workers < 1 || workers > 3) throw new Error("invalid_worker_count");
    if (!Number.isInteger(batch_size) || batch_size < 1 || batch_size > 22) {
      throw new Error("invalid_batch_size");
    }
    options = {workers, batch_size};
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
    run = create(id, input, options.workers);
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
    if (!jobs.has(id)) throw new Error("job_not_found");
    return structuredClone(jobs.get(id));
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
  return {mode: "simulation", limits, createJob, getJob, subscribe, current, listJobs, settings, configure,
    getAnalysis: id => find(id).analysis(), actions};
}

if (typeof module !== "undefined") module.exports = createSimulationClient;
