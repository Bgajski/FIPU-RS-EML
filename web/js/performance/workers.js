"use strict";

// Run small independent simulations. Neither the shared job nor the timing table is touched.
function compareWorkers(operators, batchSize, settings) {
  const limits = (typeof module === "undefined" ? searchLimits : require("../search/limits.js").searchLimits).offline;
  if (!Number.isInteger(operators) || operators < 0 || operators > limits.operators) throw new RangeError("simulation_case");
  const create = typeof module === "undefined" ? createSimulation : require("../simulation/run.js");
  const defaults = {
    reference: ["x", "exp(x)", "exp(exp(x))"][operators],
    from: -1, to: 1, points: 5, tolerance: 1e-6
  };
  const input = {...(settings || defaults), operators, batch_size: batchSize};
  return Array.from({length: create.capacity}, (_, i) => {
    const workers = i + 1;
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
    const color = ["#00618c", "#a35818"][i];
    let d = "M55 245";
    for (const item of points.slice(1)) d += " H" + x(item.tick) + " V" + y(item.completed);
    const path = addSvg(svg, "path", {d, fill: "none", stroke: color,
      "stroke-width": 3, "stroke-dasharray": ["none", "10 4"][i]});
    addSvg(path, "title", {}, ui.t("workerCountLabel") + workers + ui.t("stepsSuffix") + ticks);
    addSvg(svg, "circle", {cx: x(ticks), cy: 37, r: 5, fill: color});
    if (i === 0 || series[i - 1].ticks !== ticks) {
      addSvg(svg, "text", {x: x(ticks), y: 24, "text-anchor": "middle", "font-weight": "bold"}, ticks);
    }
  });
  const selected = series.at(-1);
  svg.setAttribute("aria-label", ui.t("trialGraph", series[0].ticks, selected.workers, selected.ticks));
}

function mountWorkerComparison() {
  const byId = id => document.getElementById(id);
  const buttons = document.querySelectorAll("#study-tabs [data-panel]");
  const menu = byId("trial-case");
  const size = byId("trial-size");
  const body = byId("trial-rows");
  const examples = buildScenarios(offlineScenarios, referenceFunctions.get("ln(x)").preset, false);
  let rows;
  let selected;
  let best;
  const example = () => examples[menu.selectedIndex];

  // All runnable examples share the same inputs as the corrected search presets.
  for (const [i, item] of examples.entries()) {
    const option = new Option("", String(i + 1));
    ui.bind(option, () => item.number + " · " + ui.t("example." + item.id));
    menu.add(option);
  }
  for (let n = 1; n <= searchLimits.offline.batch_size; n++) size.add(new Option(String(n), String(n)));
  size.value = String(example().execution.batch_size);

  function open(button) {
    for (const item of buttons) {
      item.setAttribute("aria-pressed", String(item === button));
      byId(item.dataset.panel).hidden = item !== button;
    }
    byId("study-tag").textContent = button.dataset.tag;
    if (button.dataset.panel === "study-simulation" && !rows) refresh();
  }

  function refresh() {
    const input = example().recommended;
    rows = compareWorkers(input.operators, Number(size.value), input);
    // Compare the completed runs independently of the planning formula.
    best = rows.reduce((a, b) => b.ticks < a.ticks ? b : a);
    selected = best;
    body.replaceChildren();
    for (const row of rows) {
      const tr = body.insertRow();
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = row.workers;
      button.onclick = () => {
        selected = row;
        drawSelection();
      };
      tr.insertCell().append(button);
      tr.insertCell().textContent = row.counts.join(" + ");
      const steps = tr.insertCell();
      steps.style.setProperty("--fill", 100 * row.ticks / rows[0].ticks + "%");
      steps.textContent = row.ticks;
      tr.classList.toggle("recommended", row === best);
    }
    drawComparison();
  }

  function drawSelection() {
    const first = rows[0];
    const series = selected === first ? [first] : [first, selected];
    for (const [i, row] of rows.entries()) {
      const button = body.rows[i].querySelector("button");
      button.setAttribute("aria-pressed", String(row === selected));
      const suffix = row === best ? " · " + ui.t("trialBestLabel") : "";
      button.setAttribute("aria-label", ui.t("trialFocus", row.workers) + suffix);
      body.rows[i].classList.toggle("selected", row === selected);
    }
    byId("trial-baseline").textContent = ui.t("trialBaseline", first.ticks);
    byId("trial-selected").hidden = selected === first;
    byId("trial-selected").textContent = ui.t("trialSelected", selected.workers, selected.ticks);
    const idle = selected.counts.filter(n => n === 0).length;
    const hint = idle ? ui.t("poolSurplus", idle, selected.ticks) :
      selected.ticks > best.ticks ? ui.t("poolComparison", selected.ticks, best.ticks) :
      selected !== best ? ui.t("poolTie", best.workers, best.ticks) :
      ui.t(best.workers === 1 ? "trialSingle" : "trialBest");
    byId("trial-explain").textContent = hint;
    drawWorkerProgress(byId("trial-chart"), series);
  }

  function drawComparison() {
    const {recommended: input, correction} = example();
    const first = rows[0];
    byId("trial-info").textContent = ui.t("candidateLabel") + first.candidates + ui.t("batchLabel") + first.batches;
    byId("trial-details").textContent = ui.t("trialDetails", input.reference, ui.decimal(input.from),
      ui.decimal(input.to), input.points, input.operators, ui.decimal(input.tolerance)) +
      (correction ? " · " + ui.t("trialCorrected") : "");
    byId("trial-winner").textContent = ui.t("trialWinner", best.workers, best.ticks);
    const equal = rows.every(row => JSON.stringify(row.matches) === JSON.stringify(first.matches));
    const matches = byId("trial-match");
    matches.textContent = equal ? ui.t("trialConsistency", rows.length, first.matches.length) :
      ui.t("differentResults");
    if (equal) {
      for (const match of first.matches) {
        matches.append(document.createElement("br"), match.expression + " · " + ui.t("numericalSentence"));
      }
    }
    drawSelection();
  }

  ui.onChange(() => {
    const active = [...buttons].find(button => button.getAttribute("aria-pressed") === "true");
    if (active) byId("study-tag").textContent = active.dataset.tag;
    if (rows) drawComparison();
  });
  buttons.forEach(button => button.addEventListener("click", () => open(button)));
  menu.onchange = () => {
    size.value = String(example().execution.batch_size);
    refresh();
  };
  size.onchange = refresh;

  // Preview the chosen preset independently. Neither form edits nor live jobs change.
  byId("compare-preset").onclick = () => {
    const index = examples.findIndex(item => item.id === byId("scenario").value);
    if (index < 0) return;
    menu.selectedIndex = index;
    size.value = String(example().execution.batch_size);
    refresh();
    open(document.querySelector('[data-panel="study-simulation"]'));
    window.location.hash = "benchmarks";
    menu.focus({preventScroll: true});
  };
}

if (typeof module !== "undefined") module.exports = compareWorkers;
