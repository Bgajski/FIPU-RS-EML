"use strict";

// Tree nodes only. This model assumes separate trees and no retained copies.
function estimateSpace(row, batchSize, workers, queue) {
  const create = typeof module === "undefined" ? createSimulation : require("../simulation/run.js");
  if (!Number.isInteger(workers) || workers < 1 || workers > create.capacity ||
      !Number.isInteger(queue) || queue < 0 ||
      !Number.isSafeInteger(batchSize) || batchSize < 1) throw new RangeError("space_input");
  const width = 2 * row.k + 1;
  return {
    ...row, depth: row.k + 1,
    all: row.total * width,
    active: Math.min(row.total, (queue + workers) * batchSize) * width,
    one: Math.min(row.total, batchSize) * width
  };
}

function updateSpace(rows, index, size, enabled) {
  const byId = id => document.getElementById(id);
  for (const id of ["space-settings", "space-details"]) byId(id).hidden = !enabled;
  for (const id of ["work-details", "estimate", "work-settings"]) byId(id).hidden = enabled;
  if (!enabled) return;

  const workers = Number(byId("space-workers").value);
  const queue = Number(byId("space-queue").value);
  const model = rows.map(row => estimateSpace(row, size, workers, queue));
  const selected = model[index];
  byId("space-limit").textContent = ui.t("atMost", index);
  for (const field of ["all", "active", "one", "depth"]) {
    byId("space-" + field).textContent = selected[field].toLocaleString(ui.locale);
  }
  return model;
}
if (typeof module !== "undefined") module.exports = estimateSpace;
