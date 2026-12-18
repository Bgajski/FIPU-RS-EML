"use strict";

// Count work by tree size. No candidate trees or sample arrays are allocated.
function estimateWork(limit, points, batchSize) {
  const config = (typeof module === "undefined" ? searchLimits : require("../search-limits.js").searchLimits);
  if (!Number.isInteger(limit) || limit < 0 || limit > config.chartOperators ||
      !Number.isSafeInteger(points) || points < 2 ||
      !Number.isSafeInteger(batchSize) || batchSize < 1) throw new RangeError("workload_input");

  const count = typeof module === "undefined" ? countTrees : require("./growth.js");
  let nodes = 0;
  return count(limit).map(({exact, total}, k) => {
    nodes += exact * (2 * k + 1);
    const visits = nodes * points;
    if (!Number.isSafeInteger(visits)) throw new RangeError("workload_overflow");
    return {
      k, shapes: exact / 2 ** (k + 1), exact, total,
      checks: total * points, visits,
      batches: Math.ceil(total / batchSize),
      last: (total - 1) % batchSize + 1
    };
  });
}
if (typeof module !== "undefined") module.exports = estimateWork;
