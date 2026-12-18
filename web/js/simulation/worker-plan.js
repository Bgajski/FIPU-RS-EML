"use strict";

// Predict the simulator's end tick without evaluating expressions or creating a job.
// Each batch costs one pull, one tick per candidate and one submission.
function planWorkers(operators, batchSize) {
  const limits = (typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits).offline;
  const count = typeof module === "undefined" ? countTrees : require("../planning/growth.js");
  const create = typeof module === "undefined" ? createSimulation : require("./run.js");
  if (!Number.isInteger(operators) || operators < 0 || operators > limits.operators) throw new RangeError("operator_limit");
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > limits.batch_size) throw new RangeError("batch_size");

  const candidates = count(operators).at(-1).total;
  const batches = Math.ceil(candidates / batchSize);
  const steps = [];
  for (let workers = 1; workers <= create.capacity; workers++) {
    const available = Array(workers).fill(0);
    for (let start = 0; start < candidates; start += batchSize) {
      // Break ties in worker ID order, as in the actual pull loop.
      const next = available.indexOf(Math.min(...available));
      const size = Math.min(batchSize, candidates - start);
      available[next] += size + 2;
    }
    steps.push(Math.max(...available));
  }

  const minimum = Math.min(...steps);
  // When several pools tie, take the smallest one.
  return {candidates, batches, steps, minimum, workers: steps.indexOf(minimum) + 1};
}

if (typeof module !== "undefined") module.exports = planWorkers;
