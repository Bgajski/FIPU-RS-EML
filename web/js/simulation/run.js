"use strict";

// One tick is one action for each available worker. There is no wall-clock measurement.
function createSimulation(id, input, workerCount = 2) {
  const create = typeof module === "undefined" ? createCoordinator : require("./coordinator.js");
  const engine = typeof module === "undefined" ? localEngine : require("../local-engine.js");
  if (!Number.isSafeInteger(workerCount) || workerCount < 1 || workerCount > 3) {
    throw new Error("invalid_worker_count");
  }
  const workers = Array.from({length: workerCount}, (_, i) => ({
    worker_id: "worker-" + (i + 1), online: true, task: null, results: []
  }));
  const coordinator = create(id, input, workers.map(w => w.worker_id));

  let matchedRequest = null;
  let replayResult = null;

  function work(worker) {
    if (!worker.online) return;
    const {task, results, worker_id} = worker;
    if (!task) {
      worker.task = coordinator.pull(worker_id);
      return;
    }
    if (results.length < task.trees.length) {
      if (!coordinator.heartbeat(task)) throw new Error("expired_task");
      const tree = task.trees[results.length];
      results.push(engine.inspect(tree, task.samples, task.tolerance));
      return;
    }
    const {job_id, batch_id, attempt} = task;
    const request = {job_id, batch_id, worker_id, attempt, results};
    const result = coordinator.submit(request);
    if (result !== "accepted") throw new Error("worker_submission_" + result);
    if (!matchedRequest && results.some(r => r.status === "match")) {
      matchedRequest = structuredClone(request);
    }
    worker.task = null;
    worker.results = [];
  }

  function stopFirst() {
    const first = workers[0];
    if (first.task && coordinator.stop(first.task)) {
      first.online = false;
      first.task = null;
      first.results = [];
    }
    return snapshot();
  }

  function cancel() {
    coordinator.cancel();
    for (const worker of workers) {
      worker.task = null;
      worker.results = [];
    }
    return snapshot();
  }

  function counters() {
    const job = coordinator.snapshot();
    return {matches: job.matches.length, completed_batches: job.completed_batches};
  }

  function replay() {
    if (matchedRequest && coordinator.snapshot().status === "completed") {
      const before = counters();
      const outcome = coordinator.submit(structuredClone(matchedRequest));
      replayResult = {batch_id: matchedRequest.batch_id, before, after: counters(), outcome};
    }
    return snapshot();
  }

  function snapshot() {
    const job = coordinator.snapshot();
    job.replay = structuredClone(replayResult);
    job.workers = workers.map(w => ({
      worker_id: w.worker_id, online: w.online, batch_id: w.task?.batch_id ?? null,
      inspected: w.results.length, size: w.task?.trees.length ?? 0
    }));
    return job;
  }

  function step() {
    if (coordinator.nextTick()) workers.forEach(work);
    return snapshot();
  }

  function finish() {
    let job = snapshot();
    const bound = 2 * job.total_candidates + 4 * job.total_batches + 4;
    for (let i = 0; i < bound; i++) {
      if (!["queued", "running"].includes(job.status)) return job;
      job = step();
    }
    throw new Error("simulation_stalled");
  }

  return {step, finish, stopFirst, cancel, replay, snapshot, analysis: coordinator.analysis};
}

if (typeof module !== "undefined") module.exports = createSimulation;
