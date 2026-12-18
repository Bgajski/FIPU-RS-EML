"use strict";

// Keep the same generator, sample validation and strict tolerance as phase 1.
function createCoordinator(id, settings, workerIds) {
  const limits = (typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits).offline;
  const engine = typeof module === "undefined" ? localEngine : require("../search/local-engine.js");
  const validate = typeof module === "undefined" ? checkInput : require("../search/input.js").checkInput;
  const input = {...settings};
  const {samples, error} = validate(input, limits);
  if (error) throw new Error(error);
  const size = input.batch_size;
  if (!Number.isInteger(size) || size < 1 || size > limits.batch_size) throw new Error("invalid_batch_size");
  const candidates = engine.generate(input.operators);
  const batches = [];
  const events = [];
  const stopped = new Map();
  const leaseTicks = 2;
  let tick = 0;
  let status = "queued";

  for (let first = 0; first < candidates.length; first += size) {
    batches.push({
      batch_id: "B-" + String(batches.length + 1).padStart(3, "0"),
      trees: candidates.slice(first, first + size), status: "queued",
      worker_id: null, attempt: 0, receipt: null
    });
  }

  function record(type, batch, level = "info", details = {}) {
    events.push({tick, type, level, batch_id: batch?.batch_id ?? null,
      worker_id: batch?.worker_id ?? null, attempt: batch?.attempt ?? null, ...details});
  }

  function nextTick() {
    if (status !== "queued" && status !== "running") return false;
    status = "running";
    tick++;
    for (const batch of batches) {
      if (batch.status !== "assigned" || tick < batch.expires) continue;
      record("expired", batch, "warning");
      batch.status = "queued";
      batch.worker_id = null;
      batch.expires = null;
    }
    return true;
  }

  // Each worker asks for a batch. There is at most one live assignment per worker.
  function pull(workerId) {
    if (status !== "running" || stopped.has(workerId) || !workerIds.includes(workerId)) return null;
    if (batches.some(b => b.status === "assigned" && b.worker_id === workerId)) return null;
    const batch = batches.find(b => b.status === "queued");
    if (!batch) return null;
    batch.status = "assigned";
    batch.worker_id = workerId;
    batch.attempt++;
    batch.expires = tick + leaseTicks;
    record(batch.attempt === 1 ? "claimed" : "reassigned", batch);
    return structuredClone({job_id: id, batch_id: batch.batch_id, worker_id: workerId,
      attempt: batch.attempt, trees: batch.trees, samples, tolerance: input.tolerance});
  }

  function owns(batch, message) {
    return status === "running" && batch?.status === "assigned" &&
      message.job_id === id && message.worker_id === batch.worker_id &&
      message.attempt === batch.attempt && tick < batch.expires && !stopped.has(message.worker_id);
  }

  function heartbeat(task) {
    const batch = batches.find(b => b.batch_id === task.batch_id);
    if (!owns(batch, task)) return false;
    batch.expires = tick + leaseTicks;
    return true;
  }

  // The operator observes the failure. The scheduler still waits for expiry.
  function stop(task, automatic = false) {
    const batch = batches.find(b => b.batch_id === task.batch_id);
    if (workerIds.length - stopped.size < 2 || !owns(batch, task)) return false;
    stopped.set(task.worker_id, {batch, attempt: task.attempt, automatic});
    record("stopped", batch, "warning", {expires: batch.expires, automatic});
    return true;
  }

  // This exercise waits for reassignment so the returning worker cannot reclaim its lost task.
  function recovery(workerId) {
    const loss = stopped.get(workerId);
    if (!loss) return null;
    const {batch, attempt, automatic} = loss;
    const ready = status === "running" && batch.attempt > attempt && batch.worker_id !== workerId;
    return {batch_id: batch.batch_id, automatic, ready};
  }

  function restore(workerId) {
    const prior = recovery(workerId);
    if (!prior?.ready) return false;
    stopped.delete(workerId);
    // A worker returning to the pool does not take ownership of any batch.
    record("restored", null, "info", {
      worker_id: workerId, previous_batch_id: prior.batch_id, automatic: prior.automatic
    });
    return true;
  }

  function validResult(row) {
    if (!row || !Number.isInteger(row.focus) || !samples[row.focus]) return false;
    if (["domain", "overflow", "error_range"].includes(row.status)) return row.maximum === null;
    if (!Number.isFinite(row.maximum) || row.maximum < 0) return false;
    return row.status === (row.maximum < input.tolerance ? "match" : "outside");
  }

  function submit(message) {
    const batch = batches.find(b => b.batch_id === message.batch_id);
    if (batch?.receipt && message.job_id === id) {
      const first = batch.receipt;
      if (first.worker_id !== message.worker_id || first.attempt !== message.attempt) return "stale";
      const identical = Array.isArray(message.results) && first.results.length === message.results.length &&
        first.results.every((row, i) => row.status === message.results[i]?.status &&
          row.focus === message.results[i].focus && row.maximum === message.results[i].maximum);
      if (!identical) return "conflict";
      record("duplicate", batch);
      return "duplicate";
    }
    if (!owns(batch, message)) return "stale";
    if (!Array.isArray(message.results) || message.results.length !== batch.trees.length ||
        !batch.trees.every((_, i) => validResult(message.results[i]))) return "invalid";

    // One in-memory record is the source of all committed counts and matches.
    batch.receipt = structuredClone(message);
    batch.expires = null;
    batch.status = "completed";
    // Save just the count for the event viewer, never a second copy of the results.
    const count = message.results.filter(row => row.status === "match").length;
    record("completed", batch, "info", {match_count: count});
    if (batches.every(b => b.receipt)) status = "completed";
    return "accepted";
  }

  function cancel() {
    if (!["queued", "running"].includes(status)) return;
    status = "cancelled";
    for (const batch of batches) {
      if (batch.receipt) continue;
      batch.status = "cancelled";
      batch.expires = null;
      batch.worker_id = null;
    }
    record("cancelled");
  }

  function snapshot() {
    const completed = batches.filter(b => b.receipt);
    const matches = [];
    for (const batch of completed) {
      batch.receipt.results.forEach((result, i) => {
        if (result.status === "match") {
          matches.push({expression: batch.trees[i].expression, max_abs_error: result.maximum});
        }
      });
    }
    return structuredClone({
      job_id: id, status, tick, input, matches, events,
      total_candidates: candidates.length, total_batches: batches.length,
      completed_candidates: completed.reduce((sum, b) => sum + b.trees.length, 0),
      completed_batches: completed.length,
      batches: batches.map(({trees, receipt, ...state}) => ({...state, size: trees.length}))
    });
  }

  function analysis() {
    const entries = batches.flatMap((b, i) => b.trees.map((tree, j) => ({
      tree, batch: i + 1, status: "pending", ...b.receipt?.results[j]
    })));
    return structuredClone({entries, samples, tolerance: input.tolerance, reference: input.reference});
  }

  return {nextTick, pull, heartbeat, stop, recovery, restore, submit, cancel, snapshot, analysis};
}

if (typeof module !== "undefined") module.exports = createCoordinator;
