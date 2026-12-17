"use strict";

// Keep the input in milliseconds. Use seconds for the graph.
function durationSeries(rows) {
  return rows.map(row => ({
    workers: row.workers,
    seconds: row.elapsed_ms.map(ms => ms / 1000),
    median: row.median_ms / 1000
  }));
}

function chartNumber(value) {
  if (value !== 0 && (value < 0.001 || value >= 10000)) return value.toExponential(2).replace(".", ",");
  return Number(value.toPrecision(4)).toLocaleString("hr-HR", {maximumFractionDigits: 7});
}

// A common zero baseline and identical worker positions make the two charts comparable.
function drawWorkerAxes(svg, max, tickCount, unit) {
  svg.replaceChildren();
  const x = n => 137 + (n - 1) * 145;
  const y = value => 242 - 204 * value / max;
  for (let i = 0; i <= tickCount; i++) {
    const value = max * i / tickCount;
    const line = y(value);
    addSvg(svg, "line", {x1: 72, x2: 493, y1: line, y2: line, stroke: i ? "#d3dee6" : "#899eab"});
    addSvg(svg, "text", {x: 66, y: line + 5, "text-anchor": "end"}, chartNumber(value));
  }
  addSvg(svg, "text", {x: 72, y: 18}, unit);
  for (const n of [1, 2, 3]) addSvg(svg, "text", {x: x(n), y: 263, "text-anchor": "middle"}, n);
  addSvg(svg, "text", {x: 282, y: 288, "text-anchor": "middle"}, "Broj radnika");
  return {x, y};
}

function drawDurations(svg, rows) {
  const series = durationSeries(rows);
  const max = Math.max(...series.flatMap(row => row.seconds));
  const unit = 10 ** Math.floor(Math.log10(max / 5));
  const ceiling = Math.ceil(max / (5 * unit)) * 5 * unit;
  const {x, y} = drawWorkerAxes(svg, ceiling, 5, "Sekunde");
  for (const row of series) {
    const center = x(row.workers);
    addSvg(svg, "rect", {x: center - 48, y: y(row.median), width: 96, height: 242 - y(row.median), fill: "#eaf5fa"});
    addSvg(svg, "line", {x1: center - 48, x2: center + 48, y1: y(row.median), y2: y(row.median),
      stroke: "#00618c", "stroke-width": 3.2, class: "median"});
    row.seconds.forEach((value, i) => {
      const dot = addSvg(svg, "circle", {cx: center + (i - 1) * 30, cy: y(value), r: 5.5,
        fill: "#a95415", stroke: "white", "stroke-width": 1.4, class: "observation"});
      addSvg(dot, "title", {}, "Radnici " + row.workers + " · Pokretanje " + (i + 1) +
        " · " + String(value).replace(".", ",") + " s");
    });
  }
  svg.setAttribute("aria-label", "Medijani u sekundama za 1, 2 i 3 radnika redom " +
    series.map(row => chartNumber(row.median)).join(" / ") + ". Sva trajanja su u tablici.");
}

if (typeof module !== "undefined") module.exports = durationSeries;
