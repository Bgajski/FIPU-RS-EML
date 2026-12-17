"use strict";

// Only the model depends on the assumed serial share. Keep full precision for comparisons.
function compareSpeedup(rows, candidates, percent) {
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) throw new RangeError("serial_share");
  if (!Number.isSafeInteger(candidates) || candidates < 1) throw new RangeError("candidate_count");
  const s = percent / 100;
  return rows.map(({workers, median_ms}) => ({
    workers, speedup: rows[0].median_ms / median_ms,
    ideal: workers, model: 1 / (s + (1 - s) / workers),
    throughput: candidates * 1000 / median_ms
  }));
}

function drawSpeedup(svg, comparison) {
  const max = Math.max(3, ...comparison.map(row => row.speedup));
  const top = max === 3 ? 3 : Math.ceil(max);
  const {x, y} = drawWorkerAxes(svg, top, top <= 5 ? top : 4, "Ubrzanje Sₙ");
  addSvg(svg, "line", {x1: 72, x2: 493, y1: y(1), y2: y(1), stroke: "#556672",
    "stroke-width": 1.5, class: "baseline"});
  addSvg(svg, "text", {x: 501, y: y(1) - 6, "text-anchor": "end"}, "1×");
  for (const [key, color, dash] of [
    ["ideal", "#687b89", "8 5"], ["model", "#995315", "3 4"], ["speedup", "#00618c", "none"]
  ]) {
    const points = comparison.map(r => x(r.workers) + "," + y(r[key])).join(" ");
    addSvg(svg, "polyline", {points, stroke: color, fill: "none", "stroke-width": 2.8,
      "stroke-dasharray": dash, class: key});
  }
  for (const row of comparison) {
    const dot = addSvg(svg, "circle", {cx: x(row.workers), cy: y(row.speedup), r: 5.9,
      fill: row.speedup < 1 ? "#9a3426" : "#00618c", stroke: "white", "stroke-width": 1.5});
    addSvg(dot, "title", {}, "Radnici " + row.workers + " · " + chartNumber(row.speedup) + " ×");
  }
  svg.setAttribute("aria-label", "Ubrzanje s 1, 2 i 3 radnika redom " +
    comparison.map(r => chartNumber(r.speedup)).join(" / ") + ". Usporedba s idealnom podjelom i Amdahlovim modelom.");
}

function mountSpeedup(panel, rows, input) {
  const pick = name => panel.querySelector("." + name);
  const slider = pick("serial-share");
  const plan = estimateWork(input.operators, input.points, input.batch_size).at(-1);
  const format = n => n.toLocaleString("hr-HR", {maximumFractionDigits: 2});
  pick("series-size").textContent = "Kandidati " + format(plan.total) + " · Paketi " + format(plan.batches) +
    " · Najviše provjera u punom prolazu " + format(plan.checks);
  const two = rows[1].median_ms;
  const three = rows[2].median_ms;
  const change = three < two ? "kraće nego s dva" : three > two ? "dulje nego s dva" : "jednako kao s dva";
  pick("third-worker").textContent = "S tri radnika pretraga prema medijanu traje " + change +
    ". Usporedi i raspon triju trajanja u svakoj skupini. Omjer ispod 1 znači usporavanje u odnosu na jednog radnika.";
  function refresh() {
    const comparison = compareSpeedup(rows, plan.total, Number(slider.value));
    pick("share-label").textContent = slider.value + " %";
    slider.setAttribute("aria-valuetext", slider.value + " %");
    drawSpeedup(pick("speedup-chart"), comparison);
    const body = pick("model-rows");
    body.replaceChildren();
    for (const item of comparison) {
      const row = body.insertRow();
      for (const value of [item.workers, formatSpeedup(item.ideal), formatSpeedup(item.model),
        formatSpeedup(item.speedup), item.throughput < 0.01 ? chartNumber(item.throughput) : format(item.throughput)]) {
        row.insertCell().textContent = value;
      }
      if (item.speedup < 1) row.cells[3].className = "slowdown";
    }
  }
  slider.oninput = refresh;
  refresh();
}
if (typeof module !== "undefined") module.exports = compareSpeedup;
