"use strict";

function mountPlanner(simulation, showWorkEstimate) {
  const byId = id => document.getElementById(id);
  const planner = byId("planner");
  const controls = {
    operators: byId("plan-operators"), points: byId("plan-points"),
    batch_size: byId("plan-size"), workers: byId("plan-workers")
  };
  const number = value => value.toLocaleString(ui.locale);
  const cap = searchLimits.planning;
  const baseline = searchLimits.benchmark;
  const range = (select, min, max) => {
    for (let value = min; value <= max; value++) select.add(new Option(String(value), String(value)));
  };
  range(controls.operators, 0, searchLimits.chartOperators);
  range(controls.workers, 1, cap.workers);
  controls.points.max = cap.points;
  controls.batch_size.max = cap.batch_size;
  const reduce = byId("plan-reduce");
  const gap = byId("plan-warning");
  const currentGraph = byId("graph-current");
  const workGraph = byId("plan-growth");
  const spaceGraph = byId("plan-space");
  for (const button of [currentGraph, workGraph, spaceGraph]) button.hidden = !showWorkEstimate;
  workGraph.onclick = () => showWorkEstimate(read(), "work");
  spaceGraph.onclick = () => showWorkEstimate(read(), "space");
  let suggestion;

  function read() {
    return {
      operators: Number(controls.operators.value), points: controls.points.valueAsNumber,
      batch_size: controls.batch_size.valueAsNumber, workers: Number(controls.workers.value)
    };
  }

  function draw() {
    const input = read();
    const row = assessWorkload(input);
    for (const [key, field] of Object.entries(controls)) {
      field.setAttribute("aria-invalid", String(row.error === key));
    }
    byId("plan-result").hidden = Boolean(row.error);
    byId("plan-error").textContent = row.error ?
      ui.t("planRange", ui.t(row.error === "points" ? "pointCount" : "batchSize"),
        controls[row.error].min, controls[row.error].max) : "";
    workGraph.disabled = spaceGraph.disabled = Boolean(row.error);
    if (row.error) return;
    for (const name of ["total", "batches", "checks"]) byId("plan-" + name).textContent = number(row[name]);
    gap.dataset.level = row.level;
    byId("plan-message").textContent = describeWorkload(row);
    byId("plan-idle").textContent = row.idle ? ui.t("planIdle", row.idle) : "";
    suggestion = row.level === "over" ? cap.operators : baseline.operators;
    reduce.hidden = row.level === "normal";
    reduce.textContent = ui.t("planReduce", suggestion);
    byId("plan-model").textContent = ui.t("planModel", number(row.last), number(row.all), number(row.active),
      searchLimits.readyBatches);
  }

  function fill(settings) {
    for (const [key, control] of Object.entries(controls)) control.value = String(settings[key]);
    draw();
  }

  function showCurrent(input, workers, invalid) {
    const available = !invalid && input.operators <= searchLimits.chartOperators;
    byId("current-work").hidden = !available;
    byId("inspect-draft").hidden = !(invalid && Number.isInteger(input.operators) &&
      input.operators > searchLimits.offline.operators && input.operators <= searchLimits.chartOperators);
    if (!available) return;
    const row = estimateWork(input.operators, input.points, input.batch_size).at(-1);
    byId("current-figures").textContent = ui.t("currentWork", number(row.total), number(row.batches), number(row.checks));
    currentGraph.onclick = () => showWorkEstimate({...input, workers}, "work");
    const extra = workers - row.batches;
    byId("current-idle").textContent = extra > 0 ? ui.t("planIdle", extra) : "";
  }

  byId("inspect-draft").onclick = () => {
    fill({...read(), operators: byId("operators").valueAsNumber, points: byId("points").valueAsNumber});
    planner.open = true;
    controls.operators.focus();
  };
  reduce.onclick = () => {
    controls.operators.value = String(suggestion);
    draw();
    controls.operators.focus();
  };
  byId("plan-baseline").onclick = () => fill({...baseline, workers: 3});
  for (const field of Object.values(controls)) field.addEventListener("input", draw);
  ui.onChange(draw);
  fill({...baseline, operators: cap.operators, workers: 3});
  // Observe the validated draft, including resets, example loads and locale changes.
  byId("settings").addEventListener("search-validated", event => {
    const {input, invalid} = event.detail;
    const simulated = simulation && byId("execution").value === "simulation";
    showCurrent(input, simulated ? simulation.settings().workers : 1, invalid);
  });
}
