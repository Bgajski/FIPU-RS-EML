"use strict";

// Count ordered trees without constructing them. Each pair of subtrees uses one E at its root.
function countTrees(limit) {
  const rows = [{exact: 2, total: 2}];
  for (let k = 1; k <= limit; k++) {
    let exact = 0;
    for (let left = 0; left < k; left++) {
      exact += rows[left].exact * rows[k - 1 - left].exact;
    }
    rows.push({exact, total: rows[k - 1].total + exact});
  }
  return rows;
}

// Plot both metrics on one scale. The table buttons provide keyboard selection.
function drawGrowthCurve(svg, lines, selected, log, select) {
  svg.replaceChildren();
  const max = Math.max(...lines.flatMap(line => line.values));
  const exponent = Math.ceil(Math.log10(max));
  const ceiling = log ? 10 ** exponent : Math.ceil(max / 10 ** (exponent - 1)) * 10 ** (exponent - 1);
  const x = i => 77 + i * 46;
  const y = n => 276 - 236 * (log ? Math.log10(n) / exponent : n / ceiling);
  const ticks = log ? Array.from({length: exponent + 1}, (_, i) => 10 ** i) :
    Array.from({length: 6}, (_, i) => ceiling * i / 5);
  for (const tick of ticks) {
    const label = tick >= 1000000 ? ui.decimal(tick.toExponential().replace("e+", "e")) : tick.toLocaleString(ui.locale);
    addSvg(svg, "line", {x1: 73, x2: 546, y1: y(tick), y2: y(tick), stroke: "#d3dee6"});
    addSvg(svg, "text", {x: 66, y: y(tick) + 5, "text-anchor": "end"}, label);
  }
  addSvg(svg, "line", {x1: x(selected), x2: x(selected), y1: 25, y2: 276,
    stroke: "#aa790a", "stroke-dasharray": "4 3"});
  for (const {values, color, dashed} of lines) {
    const points = values.map((v, i) => x(i) + "," + y(v)).join(" ");
    addSvg(svg, "polyline", {points, stroke: color, fill: "none", "stroke-width": 2.5,
      "stroke-dasharray": dashed ? "6 4" : "none"});
    values.forEach((v, i) => {
      const r = i === selected ? 6 : 3.8;
      if (dashed) {
        addSvg(svg, "rect", {x: x(i) - r, y: y(v) - r, width: 2*r, height: 2*r,
          stroke: color, fill: "white", "stroke-width": 1.9});
      } else {
        addSvg(svg, "circle", {cx: x(i), cy: y(v), r, fill: color, stroke: "white"});
      }
    });
  }
  lines[0].values.forEach((_, i) => {
    addSvg(svg, "text", {x: x(i), y: 300, "text-anchor": "middle",
      "font-weight": i === selected ? "bold" : "normal"}, i);
    const hit = addSvg(svg, "rect", {x: x(i)-19, y: 18, width: 38, height: 288,
      fill: "transparent", cursor: "pointer", "data-limit": i});
    const label = lines.map(line => line.name + " " + line.values[i].toLocaleString(ui.locale));
    addSvg(hit, "title", {}, "k = " + i + " · " + label.join(" · "));
    hit.addEventListener("click", () => select(i));
  });
  addSvg(svg, "text", {x: 307, y: 329, "text-anchor": "middle"}, ui.t("maxOperatorAxis"));
}

function mountGrowth() {
  const byId = id => document.getElementById(id);
  const format = value => value.toLocaleString(ui.locale);
  const points = byId("growth-points");
  const size = byId("growth-size");
  const workerSelect = byId("space-workers");
  for (let count = 1; count <= createSimulation.capacity; count++) {
    workerSelect.add(new Option(String(count), String(count)));
  }
  workerSelect.value = "3";
  const svg = byId("growth-chart");
  const buttons = [];
  let selected = searchLimits.benchmark.operators;

  function select(index) {
    selected = index;
    buttons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
      button.setAttribute("aria-label", ui.t("maxOperatorAxis") + " = " + i);
    });
    const rows = estimateWork(searchLimits.chartOperators, Number(points.value), Number(size.value));
    const row = rows[index];
    const report = assessWorkload({operators: index, points: Number(points.value),
      batch_size: Number(size.value), workers: Number(workerSelect.value)});
    byId("growth-notice").dataset.level = report.level;
    byId("growth-explanation").textContent = describeWorkload(report);
    const mode = byId("growth-view").value;
    const log = byId("scale").value === "log";
    byId("limit-label").textContent = ui.t("maxOperatorAxis") + " = " + index;
    byId("check-count").textContent = format(row.total) + " × " + points.value + " = " + format(row.checks);
    for (const [field, value] of Object.entries({
      count: row.total, visits: row.visits, batches: row.batches, last: row.last
    })) byId("work-" + field).textContent = format(value);

    const space = updateSpace(rows, index, Number(size.value), mode === "space");
    const series = space ? [[ui.t("allTrees"), "all"], [ui.t("workersQueue"), "active"]] :
      mode === "total" ? [[ui.t("totalCandidates"), "total"]] :
      [[ui.t("checks"), "checks"], [ui.t("nodeVisits"), "visits"]];
    byId("growth-metric").textContent = space ? ui.t("nodeCount") :
      mode === "total" ? ui.t("totalCandidates") : ui.t("fullPassWork");
    const lines = series.map(([name, key], i) => ({
      name, values: (space || rows).map(r => r[key]), color: i ? "#955313" : "#00618c", dashed: i === 1
    }));
    const key = byId("growth-key");
    key.replaceChildren();
    if (lines.length > 1) {
      for (const item of lines) {
        const part = document.createElement("span");
        part.style.setProperty("--color", item.color);
        if (item.dashed) part.className = "dashed";
        part.textContent = item.name;
        key.append(part);
      }
    }
    svg.setAttribute("aria-label", lines.map(item => item.name + " " + format(item.values[index])).join(", "));
    byId("scale-note").textContent = log ?
      ui.t("logNote") :
      ui.t("linearNote");
    drawGrowthCurve(svg, lines, index, log, select);
  }

  estimateWork(searchLimits.chartOperators, 5, searchLimits.defaultBatch).forEach(({k, shapes, exact, total}) => {
    const tr = byId("growth-counts").insertRow();
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = k;
    button.addEventListener("click", () => select(k));
    buttons.push(button);
    tr.insertCell().append(button);
    for (const value of [shapes, exact, total]) ui.bind(tr.insertCell(), () => format(value));
  });
  if (window.katex) {
    katex.render("O\\big((q+n)\\,B\\,(2k+1)\\big)", byId("space-order"));
    katex.render("C_k \\cdot 2^{k+1}", byId("count-formula"));
    katex.render("O\\big(m\\,N(k)\\,(2k+1)\\big)", byId("work-order"));
  }
  byId("growth-options").addEventListener("change", () => select(selected));
  byId("scale").addEventListener("change", () => select(selected));
  ui.onChange(() => select(selected));
  select(selected);

  // Open the theoretical example without generating candidates or changing a search.
  function setChoice(control, value) {
    // A user-defined sample count or batch size may be absent from the preset options.
    const previous = control.querySelector("option[data-custom]");
    if (previous) previous.remove();
    const text = String(value);
    if (![...control.options].some(option => option.value === text)) {
      const extra = new Option(text, text);
      extra.dataset.custom = "true";
      control.add(extra);
    }
    control.value = text;
  }

  return function showWorkEstimate(example, mode = "work") {
    const workers = example.workers ?? 3;
    if (assessWorkload({...example, workers}).error) return;
    setChoice(points, example.points);
    setChoice(size, example.batch_size);
    setChoice(workerSelect, workers);
    setChoice(byId("space-queue"), searchLimits.readyBatches);
    byId("growth-view").value = mode;
    byId("scale").value = "log";
    select(example.operators);
    window.location.hash = "growth";
  };
}

if (typeof module !== "undefined") module.exports = countTrees;
