"use strict";

// Only the offline profile can authorize a run in this browser.
const searchLimits = Object.freeze({
  offline: Object.freeze({operators: 2, points: 101, batch_size: 22, workers: 10}),
  planning: Object.freeze({operators: 8, points: 101, batch_size: 1000, workers: 10}),
  benchmark: Object.freeze({operators: 7, points: 101, batch_size: 500}),
  chartOperators: 10,
  importedSeries: Object.freeze({operators: 10, points: 10001}),
  defaultBatch: 3,
  readyBatches: 2
});

// The coordinator owns its limits. A proposed planning profile is never a fallback.
function readCoordinatorLimits(data) {
  const values = {};
  for (const [key, min] of Object.entries({operators: 0, points: 2, batch_size: 1})) {
    const value = data?.[key];
    if (!Number.isSafeInteger(value) || value < min) throw new RangeError("invalid_limits");
    values[key] = value;
  }
  return Object.freeze(values);
}

if (typeof module !== "undefined") module.exports = {searchLimits, readCoordinatorLimits};
