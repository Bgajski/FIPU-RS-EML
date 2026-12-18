"use strict";

const benchmarkText = typeof module === "undefined" ? ui : require("../i18n/language.js");

// Arithmetic is shared. Only validated coordinator records can enter the real table.
function benchmarkRows(times) {
  const medians = times.map(row => [...row].sort((a, b) => a - b)[1]);
  return times.map((row, i) => ({
    workers: i + 1, elapsed_ms: row, median_ms: medians[i], speedup: medians[0] / medians[i]
  }));
}

function summarizeBenchmarks(runs) {
  if (!Array.isArray(runs)) throw new Error("invalid_series");
  if (runs.length === 0) return [];
  if (runs.length !== 9) throw new Error("incomplete_series");

  const first = runs[0];
  const input = first?.input;
  const validate = typeof module === "undefined" ? checkInput : require("../search/input.js").checkInput;
  const limits = typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits;
  if (!input || !Number.isSafeInteger(input.batch_size) || input.batch_size < 1 ||
      validate(input, limits.importedSeries).error) throw new Error("invalid_input");

  const parameters = ["reference", "from", "to", "points", "operators", "tolerance", "batch_size"];
  const sameSearch = run => parameters.every(key => run.input?.[key] === input[key]);
  const times = [[], [], []];
  const ids = new Set();
  const hasIds = runs.some(run => run?.job_id !== undefined);
  for (const run of runs) {
    if (run?.source !== "coordinator" || run.simulated !== false || run.failure_injected !== false ||
        run.status !== "completed" || typeof run.machine_id !== "string" ||
        !run.machine_id.trim() || run.machine_id !== first.machine_id || !sameSearch(run)) {
      throw new Error("incomparable_run");
    }
    if (hasIds) {
      if (typeof run.job_id !== "string" || !run.job_id.trim() || ids.has(run.job_id.trim())) {
        throw new Error("invalid_job_id");
      }
      ids.add(run.job_id.trim());
    }
    if (![1,2,3].includes(run.workers) || ![1,2,3].includes(run.repetition) ||
        !Number.isFinite(run.elapsed_ms) || run.elapsed_ms < 1e-6 ||
        run.elapsed_ms > Number.MAX_SAFE_INTEGER) throw new Error("invalid_run");
    const row = times[run.workers - 1];
    if (row[run.repetition - 1] !== undefined) throw new Error("duplicate_run");
    row[run.repetition - 1] = run.elapsed_ms;
  }
  return benchmarkRows(times);
}

function formatSpeedup(value) {
  const rounded = value.toFixed(3);
  if (value !== 1 && rounded === "1.000") return value < 1 ? "< 1 ×" : "> 1 ×";
  if (rounded === "0.000") return "< " + benchmarkText.decimal("0.001") + " ×";
  return benchmarkText.decimal(rounded) + " ×";
}

function showTimes(panel, rows, input) {
  const body = panel.querySelector(".measurement-table tbody");
  body.replaceChildren();
  const number = value => benchmarkText.decimal(value);
  const settings = panel.querySelector(".series-settings");
  settings.textContent = "";
  if (rows.length) {
    const {reference, from, to, points, operators, tolerance, batch_size} = input;
    settings.textContent = benchmarkText.t("seriesSettings", reference, number(from), number(to),
      points, operators, number(tolerance), batch_size);
  }
  for (const count of [1,2,3]) {
    const result = rows[count - 1];
    const row = body.insertRow();
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = count;
    row.append(label);
    const values = result ? [...result.elapsed_ms.map(number), number(result.median_ms),
      formatSpeedup(result.speedup)] : Array(5).fill("—");
    for (const text of values) row.insertCell().textContent = text;
    if (result && result.speedup < 1) row.lastElementChild.textContent += benchmarkText.t("slowdown");
  }
  const plots = panel.querySelector(".series-plots");
  if (!rows.length) {
    plots.replaceChildren();
    return;
  }
  // Retain the slider value and open details when relabelling a chart.
  if (!plots.childElementCount) {
    plots.append(document.getElementById("plot-template").content.cloneNode(true));
    benchmarkText.mount(plots);
  }
  drawDurations(plots.querySelector(".duration-chart"), rows);
  mountSpeedup(plots, rows, input);
}

let refreshMeasurements;

function mountBenchmarks(runs = []) {
  refreshMeasurements = null;
  const panel = document.getElementById("study-real");
  const description = document.getElementById("benchmark-status");
  prepareCsv(panel, null, [], []);
  let rows;
  try {
    rows = summarizeBenchmarks(runs);
  } catch {
    panel.querySelector("#benchmark-rows").replaceChildren();
    panel.querySelector(".series-settings").textContent = "";
    panel.querySelector(".series-plots").replaceChildren();
    benchmarkText.bind(description, () => benchmarkText.t("invalidJson"));
    description.dataset.state = "invalid";
    return;
  }
  description.dataset.state = rows.length ? "loaded" : "empty";
  benchmarkText.bind(description, () => rows.length ? benchmarkText.t("loadedRuns") : benchmarkText.t("empty"));
  refreshMeasurements = () => showTimes(panel, rows, runs[0]?.input);
  refreshMeasurements();
  if (rows.length) prepareCsv(panel, runs[0].input, rows, runs);
}

if (typeof module !== "undefined") {
  module.exports = summarizeBenchmarks;
  module.exports.rows = benchmarkRows;
  module.exports.formatSpeedup = formatSpeedup;
}
