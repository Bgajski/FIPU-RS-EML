"use strict";

function describeWorkload(row) {
  const format = value => value.toLocaleString(ui.locale);
  if (row.level === "over") return ui.t("planOver", searchLimits.planning.operators, format(row.total));
  if (row.level === "large") return ui.t("planLarge", row.k - 1, row.k,
    format(row.exact), format(Number(row.ratio.toFixed(2))));
  return ui.t("planNormal", searchLimits.benchmark.operators);
}

// Count structures only. The planning profile never submits work to a client.
function assessWorkload({operators, points, batch_size, workers}) {
  const limits = typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits;
  const count = typeof module === "undefined" ? estimateWork : require("./workload.js");
  const space = typeof module === "undefined" ? estimateSpace : require("./space.js");
  const cap = limits.planning;
  if (!Number.isInteger(operators) || operators < 0 || operators > limits.chartOperators) {
    return {error: "operators"};
  }
  if (!Number.isInteger(points) || points < 2 || points > cap.points) return {error: "points"};
  if (!Number.isInteger(batch_size) || batch_size < 1 || batch_size > cap.batch_size) return {error: "batch_size"};
  if (!Number.isInteger(workers) || workers < 1 || workers > cap.workers) return {error: "workers"};

  const rows = count(operators, points, batch_size);
  const row = rows[operators];
  const level = operators > cap.operators ? "over" : operators > limits.benchmark.operators ? "large" : "normal";
  return {
    ...space(row, batch_size, workers, limits.readyBatches),
    level,
    ratio: operators ? row.total / rows[operators - 1].total : null,
    idle: Math.max(0, workers - row.batches)
  };
}

if (typeof module !== "undefined") module.exports = assessWorkload;
