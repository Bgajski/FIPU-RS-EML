"use strict";

// Search only the small offline model. A pinned worker count is never overridden.
function planBatches(operators, pinnedWorkers = null) {
  const limits = (typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits).offline;
  const estimate = typeof module === "undefined" ? planWorkers : require("./worker-plan.js");
  if (pinnedWorkers !== null && (!Number.isInteger(pinnedWorkers) ||
      pinnedWorkers < 1 || pinnedWorkers > limits.workers)) throw new RangeError("worker_count");

  // Prefer fewer steps, then fewer workers, then fewer batches.
  // Ascending size resolves any remaining tie in favour of smaller batches.
  let best = null;
  for (let size = 1; size <= limits.batch_size; size++) {
    const plan = estimate(operators, size);
    if (size > plan.candidates) break;
    const workers = pinnedWorkers ?? plan.workers;
    const ticks = plan.steps[workers - 1];
    if (!best || ticks < best.ticks ||
        (ticks === best.ticks && workers < best.workers) ||
        (ticks === best.ticks && workers === best.workers && plan.batches < best.batches)) {
      best = {workers, batch_size: size, ticks, batches: plan.batches};
    }
  }
  return best;
}

if (typeof module !== "undefined") module.exports = planBatches;
