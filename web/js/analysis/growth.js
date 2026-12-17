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
    const label = tick >= 1000000 ? tick.toExponential().replace("e+", "e") : tick.toLocaleString("hr-HR");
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
    const label = lines.map(line => line.name + " " + line.values[i].toLocaleString("hr-HR"));
    addSvg(hit, "title", {}, "k = " + i + " · " + label.join(" · "));
    hit.addEventListener("click", () => select(i));
  });
  addSvg(svg, "text", {x: 307, y: 329, "text-anchor": "middle"}, "Najveći broj operatora E");
}

function mountGrowth() {
  const byId = id => document.getElementById(id);
  const format = value => value.toLocaleString("hr-HR");
  const points = byId("growth-points");
  const size = byId("growth-size");
  const svg = byId("growth-chart");
  const buttons = [];
  let selected = 7;

  function select(index) {
    selected = index;
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    const rows = estimateWork(10, Number(points.value), Number(size.value));
    const row = rows[index];
    const mode = byId("growth-view").value;
    const log = byId("scale").value === "log";
    byId("limit-label").textContent = "Najveći broj operatora E = " + index;
    byId("check-count").textContent = format(row.total) + " × " + points.value + " = " + format(row.checks);
    for (const [field, value] of Object.entries({
      count: row.total, visits: row.visits, batches: row.batches, last: row.last
    })) byId("work-" + field).textContent = format(value);

    const space = updateSpace(rows, index, Number(size.value), mode === "space");
    const series = space ? [["Sva stabla", "all"], ["Radnici i red", "active"]] :
      mode === "total" ? [["Ukupan broj kandidata", "total"]] :
      [["Provjere Q", "checks"], ["Posjeti čvorovima W", "visits"]];
    byId("growth-metric").textContent = space ? "Broj čvorova u memoriji" :
      mode === "total" ? "Ukupan broj kandidata" : "Rad u punom prolazu";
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
      "Svaki korak na okomitoj osi znači deset puta veću vrijednost. Oznaka 1e6 znači milijun." :
      "Jednaki razmaci predstavljaju jednake razlike. Za male vrijednosti uključi logaritamsku ljestvicu.";
    drawGrowthCurve(svg, lines, index, log, select);
  }

  estimateWork(10, 5, 3).forEach(({k, shapes, exact, total}) => {
    const tr = byId("growth-counts").insertRow();
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = k;
    button.setAttribute("aria-label", "Najveći broj operatora E = " + k);
    button.addEventListener("click", () => select(k));
    buttons.push(button);
    tr.insertCell().append(button);
    for (const value of [shapes, exact, total]) tr.insertCell().textContent = format(value);
  });
  if (window.katex) {
    katex.render("O\\big((q+n)\\,B\\,(2k+1)\\big)", byId("space-order"));
    katex.render("C_k \\cdot 2^{k+1}", byId("count-formula"));
    katex.render("O\\big(m\\,N(k)\\,(2k+1)\\big)", byId("work-order"));
  }
  byId("growth-options").addEventListener("change", () => select(selected));
  byId("scale").addEventListener("change", () => select(selected));
  select(selected);

  // Open the theoretical example without generating candidates or changing a search.
  return function showWorkEstimate(example) {
    points.value = String(example.points);
    size.value = String(example.batch_size);
    byId("growth-view").value = "work";
    byId("scale").value = "log";
    select(example.operators);
    window.location.hash = "growth";
  };
}

if (typeof module !== "undefined") module.exports = countTrees;
