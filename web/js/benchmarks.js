"use strict";

// A draft adapter for one controlled series. The simulator never calls this with data.
function summarizeBenchmarks(runs) {
  if (!Array.isArray(runs)) throw new Error("invalid_series");
  if (runs.length === 0) return [];
  if (runs.length !== 9) throw new Error("incomplete_series");

  const first = runs[0];
  const parameters = ["reference", "from", "to", "points", "operators", "tolerance", "batch_size"];
  const sameSearch = run => parameters.every(key => run.input?.[key] != null &&
    run.input[key] === first.input?.[key]);
  const times = [[], [], []];
  for (const run of runs) {
    if (run.source !== "coordinator" || run.simulated !== false || run.failure_injected !== false ||
        run.status !== "completed" || !run.machine_id || run.machine_id !== first.machine_id ||
        !sameSearch(run)) throw new Error("incomparable_run");
    if (![1,2,3].includes(run.workers) || ![1,2,3].includes(run.repetition) ||
        !Number.isFinite(run.elapsed_ms) || run.elapsed_ms <= 0) throw new Error("invalid_run");
    const row = times[run.workers - 1];
    if (row[run.repetition - 1] !== undefined) throw new Error("duplicate_run");
    row[run.repetition - 1] = run.elapsed_ms;
  }
  const medians = times.map(row => [...row].sort((a,b) => a - b)[1]);
  return times.map((row, i) => ({
    workers: i + 1, elapsed_ms: row, median_ms: medians[i], speedup: medians[0] / medians[i]
  }));
}

function mountBenchmarks(runs = []) {
  const body = document.getElementById("benchmark-rows");
  const description = document.getElementById("benchmark-status");
  const settings = document.getElementById("benchmark-settings");
  body.replaceChildren();
  settings.textContent = "";
  let rows;
  try {
    rows = summarizeBenchmarks(runs);
  } catch {
    description.textContent = "Provjeri potpunost serije i jesu li uvjeti svih pokretanja jednaki.";
    return;
  }
  const number = value => String(value).replace(".", ",");
  description.textContent = rows.length ? "Devet mjerenja koordinatora na istom računalu." : "Još nema mjerenja.";
  if (rows.length) {
    const {reference, from, to, points, operators, tolerance, batch_size} = runs[0].input;
    settings.textContent = reference + " na [" + number(from) + ", " + number(to) + "] · Točke " +
      points + " · Najviše E " + operators + " · Tolerancija " + number(tolerance) +
      " · Veličina paketa " + batch_size;
  }
  for (const count of [1,2,3]) {
    const result = rows[count - 1];
    const row = body.insertRow();
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = count;
    row.append(label);
    const values = result ? [...result.elapsed_ms.map(number), number(result.median_ms),
      number(result.speedup.toFixed(3)) + " ×"] : Array(5).fill("—");
    for (const text of values) row.insertCell().textContent = text;
    if (result && result.speedup < 1) row.lastElementChild.textContent += " · usporavanje";
  }
}

if (typeof module !== "undefined") module.exports = summarizeBenchmarks;
