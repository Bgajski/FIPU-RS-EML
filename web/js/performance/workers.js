"use strict";

// Run small independent simulations. Neither the shared job nor the timing table is touched.
function compareWorkers(operators, batchSize) {
  if (![1, 2].includes(operators)) throw new RangeError("simulation_case");
  const create = typeof module === "undefined" ? createSimulation : require("../simulation/run.js");
  const input = {
    reference: operators === 1 ? "exp(x)" : "exp(exp(x))", operators,
    from: -1, to: 1, points: 5, tolerance: 1e-6, batch_size: batchSize
  };
  return [1, 2, 3].map(workers => {
    const run = create("comparison-" + workers, input, workers);
    const job = run.finish();
    const counts = job.workers.map(w => job.batches.filter(b => b.worker_id === w.worker_id).length);
    const points = [{tick: 0, completed: 0}];
    const accepted = new Set();
    let completed = 0;
    for (const event of job.events) {
      if (event.type !== "completed" || accepted.has(event.batch_id)) continue;
      accepted.add(event.batch_id);
      completed += job.batches.find(b => b.batch_id === event.batch_id).size;
      // Concurrent completions share the same end-of-tick value.
      if (points.at(-1).tick === event.tick) points.pop();
      points.push({tick: event.tick, completed});
    }
    return {workers, counts, points, ticks: job.tick, matches: job.matches,
      candidates: job.total_candidates, batches: job.total_batches};
  });
}

function drawWorkerProgress(svg, series) {
  svg.replaceChildren();
  const max = Math.ceil(series[0].ticks / 5) * 5;
  const x = t => 55 + 485 * t / max;
  const y = completed => 245 - 208 * completed / series[0].candidates;
  for (let i = 0; i <= 4; i++) {
    const yTick = 245 - 52 * i;
    addSvg(svg, "line", {x1: 55, x2: 540, y1: yTick, y2: yTick, stroke: "#d3dee6"});
    addSvg(svg, "text", {x: 46, y: yTick + 5, "text-anchor": "end"}, i * 25 + "%");
  }
  for (let t = 0; t <= max; t += max <= 20 ? 2 : 5) {
    addSvg(svg, "text", {x: x(t), y: 268, "text-anchor": "middle"}, t);
  }
  addSvg(svg, "text", {x: 296, y: 296, "text-anchor": "middle"}, ui.t("simulationStep"));
  series.forEach(({points, workers, ticks}, i) => {
    const color = ["#00618c", "#a35818", "#06715d"][i];
    let d = "M55 245";
    for (const item of points.slice(1)) d += " H" + x(item.tick) + " V" + y(item.completed);
    const path = addSvg(svg, "path", {d, fill: "none", stroke: color,
      "stroke-width": 3, "stroke-dasharray": ["none", "10 4", "3 4"][i]});
    addSvg(path, "title", {}, ui.t("workerCountLabel") + workers + ui.t("stepsSuffix") + ticks);
    addSvg(svg, "circle", {cx: x(ticks), cy: 37, r: 5, fill: color});
    if (i === 0 || series[i - 1].ticks !== ticks) {
      addSvg(svg, "text", {x: x(ticks), y: 24, "text-anchor": "middle", "font-weight": "bold"}, ticks);
    }
  });
  svg.setAttribute("aria-label", ui.t("workerSteps") +
    series.map(item => item.ticks).join(", "));
}

function mountWorkerComparison() {
  const byId = id => document.getElementById(id);
  const buttons = document.querySelectorAll("#study-tabs [data-panel]");
  function open(button) {
    for (const item of buttons) {
      item.setAttribute("aria-pressed", String(item === button));
      byId(item.dataset.panel).hidden = item !== button;
    }
    byId("study-tag").textContent = button.dataset.tag;
    if (button.dataset.panel === "study-simulation") refresh();
  }

  let rows;
  function refresh() {
    rows = compareWorkers(Number(byId("trial-case").value), Number(byId("trial-size").value));
    drawComparison();
  }

  function drawComparison() {
    const first = rows[0];
    byId("trial-info").textContent = ui.t("candidateLabel") + first.candidates + ui.t("batchLabel") + first.batches;
    const body = byId("trial-rows");
    body.replaceChildren();
    for (const row of rows) {
      const tr = body.insertRow();
      for (const value of [row.workers, row.counts.join(" + "), row.ticks]) tr.insertCell().textContent = value;
    }
    const equal = rows.every(row => JSON.stringify(row.matches) === JSON.stringify(first.matches));
    byId("trial-match").textContent = equal ?
      ui.t("sameMatch") + first.matches[0].expression + " · " + ui.t("numericalSentence") :
      ui.t("differentResults");
    byId("trial-explain").textContent = rows[2].counts[2] === 0 ?
      ui.t("noFreeBatch") :
      rows[1].ticks === rows[2].ticks ? ui.t("sameStep") :
      ui.t("compareTicks", rows[1].ticks, rows[2].ticks);
    drawWorkerProgress(byId("trial-chart"), rows);
  }
  ui.onChange(() => {
    const active = [...buttons].find(button => button.getAttribute("aria-pressed") === "true");
    if (active) byId("study-tag").textContent = active.dataset.tag;
    if (rows) drawComparison();
  });
  buttons.forEach(button => button.addEventListener("click", () => open(button)));
  byId("trial-settings").addEventListener("change", refresh);
}

if (typeof module !== "undefined") module.exports = compareWorkers;
