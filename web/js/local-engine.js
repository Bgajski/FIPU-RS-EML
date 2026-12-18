"use strict";

// The local search and its explanations share one generator and evaluator.
const localEngine = (() => {
  const limits = (typeof module === "undefined" ? searchLimits : require("./search-limits.js").searchLimits).offline;
  function generateLevels(limit) {
    if (!Number.isInteger(limit) || limit < 0 || limit > limits.operators) throw new RangeError("local_limit");
    const levels = [[{expression: "x"}, {expression: "1"}]];
    for (let count = 1; count <= limit; count++) {
      const trees = [];
      // One E is at the root. Split the remaining E nodes across ordered children.
      for (let i = 0; i < count; i++) {
        for (const left of levels[i]) {
          for (const right of levels[count - 1 - i]) {
            trees.push({expression: "E(" + left.expression + "," + right.expression + ")", left, right});
          }
        }
      }
      levels.push(trees);
    }
    return levels;
  }

  function generate(limit) {
    return generateLevels(limit).flat();
  }

  // Use the same strict comparison as a real local run. No job or batch is created.
  function operatorGuide(samples, tolerance, selected, limit) {
    const levels = generateLevels(limit);
    let first = null;
    let best = Infinity;
    let allPass = true;
    for (const [count, trees] of levels.entries()) {
      for (const tree of trees) {
        const result = inspect(tree, samples, tolerance);
        if (result.status === "match" && first === null) first = count;
        if (count > selected || result.maximum === null) continue;
        best = Math.min(best, result.maximum);
        if (result.status !== "match") allPass = false;
      }
    }
    return {minimum: first ?? 0, noMatch: first === null, best, allPass};
  }

  function evaluate(tree, x) {
    if (!tree.left) return {value: tree.expression === "x" ? x : 1};
    const left = evaluate(tree.left, x);
    const right = evaluate(tree.right, x);
    if (left.reason) return left;
    if (right.reason) return right;
    if (right.value <= 0) return {value: null, reason: "domain"};
    const value = Math.exp(left.value) - Math.log(right.value);
    return Number.isFinite(value) ? {value} : {value: null, reason: "overflow"};
  }

  function inspect(tree, samples, tolerance) {
    let maximum = 0;
    let focus = 0;
    for (const [index, sample] of samples.entries()) {
      const result = evaluate(tree, sample.x);
      if (result.reason) return {status: result.reason, focus: index, maximum: null};
      const error = Math.abs(result.value - sample.y);
      if (!Number.isFinite(error)) return {status: "error_range", focus: index, maximum: null};
      if (error > maximum) {
        maximum = error;
        focus = index;
      }
    }
    return {status: maximum < tolerance ? "match" : "outside", maximum, focus};
  }

  function createRun(id, input, samples) {
    const {operators, tolerance, batch_size: size} = input;
    const entries = generate(operators).map((tree, i) => ({
      tree, batch: Math.floor(i / size) + 1, status: "pending"
    }));
    const job = {
      job_id: id, status: "queued", total_candidates: entries.length, completed_candidates: 0,
      total_batches: Math.ceil(entries.length / size), completed_batches: 0, matches: []
    };
    let cursor = 0;

    function advance() {
      if (cursor >= entries.length || job.status === "cancelled") return;
      job.status = "running";
      const item = entries[cursor];
      Object.assign(item, inspect(item.tree, samples, tolerance));
      cursor++;
      // Publish results only when the full batch (including a short last one) is done.
      if (cursor % size !== 0 && cursor < entries.length) return;
      for (const row of entries.slice(job.completed_candidates, cursor)) {
        if (row.status === "match") {
          job.matches.push({expression: row.tree.expression, max_abs_error: row.maximum});
        }
      }
      job.completed_candidates = cursor;
      job.completed_batches++;
      if (cursor === entries.length) job.status = "completed";
    }

    function advanceBatch() {
      const start = job.completed_batches;
      while (job.completed_batches === start && cursor < entries.length && job.status !== "cancelled") advance();
    }

    function snapshot() {
      return {...job, matches: job.matches.map(match => ({...match}))};
    }

    function analysis() {
      return structuredClone({entries, samples, tolerance, cursor, reference: input.reference});
    }

    function cancel() {
      if (job.status === "queued" || job.status === "running") job.status = "cancelled";
    }

    return {advance, advanceBatch, snapshot, analysis, cancel};
  }

  return {generate, evaluate, inspect, operatorGuide, createRun};
})();

if (typeof module !== "undefined") module.exports = localEngine;
