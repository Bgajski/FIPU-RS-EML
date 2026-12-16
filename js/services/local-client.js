"use strict";

// The small offline client has a single active job and no worker processes.
function createLocalClient(validate) {
  const limits = {operators: 2, points: 101};
  let currentJob = null;
  let nextId = 1;

  function generateCandidates(limit) {
    const levels = [[{expression: "x", value: x => x}, {expression: "1", value: () => 1}]];
    for (let count = 1; count <= limit; count++) {
      const trees = [];
      // The root uses one E. Divide the remaining operators between ordered subtrees.
      for (let i = 0; i < count; i++) {
        for (const left of levels[i]) {
          for (const right of levels[count - 1 - i]) {
            trees.push({
              expression: "E(" + left.expression + "," + right.expression + ")",
              value(x) {
                const a = left.value(x);
                const b = right.value(x);
                if (!Number.isFinite(a) || !Number.isFinite(b) || b <= 0) return NaN;
                return Math.exp(a) - Math.log(b);
              }
            });
          }
        }
      }
      levels.push(trees);
    }
    return levels.flat();
  }

  function maximumError(candidate, samples) {
    let maximum = 0;
    for (const {x, y} of samples) {
      const value = candidate.value(x);
      if (!Number.isFinite(value)) return Infinity;
      maximum = Math.max(maximum, Math.abs(y - value));
    }
    return maximum;
  }

  async function createJob(input) {
    if (currentJob && ["queued", "running"].includes(currentJob.status)) {
      throw new Error("job_in_progress");
    }
    const {samples, error} = validate(input, limits);
    if (error) throw new Error(error);
    const {operators, tolerance, batch_size: batchSize} = input;
    if (!Number.isSafeInteger(batchSize) || batchSize < 1) throw new Error("invalid_batch_size");
    const candidates = generateCandidates(operators);
    const job = {
      job_id: "local-" + nextId++,
      status: "queued",
      total_candidates: candidates.length,
      completed_candidates: 0,
      total_batches: Math.ceil(candidates.length / batchSize),
      completed_batches: 0,
      matches: []
    };
    currentJob = job;

    function processBatch() {
      job.status = "running";
      const end = Math.min(job.completed_candidates + batchSize, candidates.length);
      for (let i = job.completed_candidates; i < end; i++) {
        const candidate = candidates[i];
        const maxError = maximumError(candidate, samples);
        if (maxError < tolerance) {
          job.matches.push({expression: candidate.expression, max_abs_error: maxError});
        }
      }
      job.completed_candidates = end;
      job.completed_batches++;
      if (end === candidates.length) job.status = "completed";
      else setTimeout(processBatch, 0);
    }
    // Yield to the browser between batches. Reading status never advances a job.
    setTimeout(processBatch, 0);
    return {job_id: job.job_id};
  }

  async function getJob(id) {
    if (!currentJob || id !== currentJob.job_id) throw new Error("job_not_found");
    return {...currentJob, matches: currentJob.matches.map(item => ({...item}))};
  }

  return {mode: "local", limits, createJob, getJob};
}

if (typeof module !== "undefined") module.exports = createLocalClient;
