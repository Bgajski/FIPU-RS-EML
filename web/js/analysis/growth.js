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

function mountGrowth() {
  const byId = id => document.getElementById(id);
  const rows = countTrees(8);
  const format = value => value.toLocaleString("hr-HR");
  const scale = byId("scale");
  const points = byId("growth-points");
  const svg = byId("growth-chart");
  const buttons = [];
  let selected = 7;

  function select(index) {
    selected = index;
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    const n = rows[index].total;
    byId("limit-label").textContent = "Najveći broj operatora E = " + index;
    byId("check-count").textContent = format(n) + " × " + points.value + " = " + format(n * Number(points.value));
    draw();
  }

  function draw() {
    const log = scale.value === "log";
    svg.replaceChildren();
    const xAt = i => 86 + i * 55;
    const yAt = n => 276 - 241 * (log ? Math.log10(n) / 6 : n / 1000000);
    const ticks = log ? [1,10,100,1000,10000,100000,1000000] : [0,200000,400000,600000,800000,1000000];
    for (const tick of ticks) {
      const y = yAt(tick);
      addSvg(svg, "line", {x1:80,x2:540,y1:y,y2:y,stroke:"#d3dee6"});
      addSvg(svg, "text", {x:71, y:y+5,"text-anchor":"end"}, format(tick));
    }
    const coords = rows.map((row,i) => xAt(i)+","+yAt(row.total)).join(" ");
    addSvg(svg, "polyline", {points:coords, fill:"none", stroke:"#00618c", "stroke-width":2.5});
    rows.forEach((row,i) => {
      const x = xAt(i);
      const y = yAt(row.total);
      addSvg(svg, "text", {x,y:297,"text-anchor":"middle"}, i);
      addSvg(svg, "circle", {cx:x,cy:y,r: i === selected ? 7.5 : 4.7,
        stroke:"white","stroke-width":1.6,fill:i === selected ? "#aa790a" : "#00618c"});
      const hit = addSvg(svg, "circle", {cx:x,cy:y,r:15,fill:"transparent",cursor:"pointer","data-limit":i});
      addSvg(hit,"title",{},"Ukupno kandidata " + format(row.total));
      hit.addEventListener("click", () => select(i));
    });
    const align = selected === 8 ? "end" : selected === 0 ? "start" : "middle";
    addSvg(svg, "text", {x:xAt(selected),y:yAt(rows[selected].total)-16, "text-anchor":align,
      "font-weight":"bold","paint-order":"stroke",stroke:"white","stroke-width":5}, format(rows[selected].total));
    addSvg(svg, "text", {x:304,y:326,"text-anchor":"middle"}, "Najveći broj operatora E");
    byId("scale-note").textContent = log ? "Svaki korak na okomitoj osi označava deset puta više kandidata." :
      "Jednaki razmaci na okomitoj osi označavaju jednaku razliku u broju kandidata.";
  }

  rows.forEach((row,i) => {
    const tr = byId("growth-counts").insertRow();
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = i;
    button.setAttribute("aria-label", "Najveći broj operatora E = " + i);
    button.addEventListener("click", () => select(i));
    buttons.push(button);
    tr.insertCell().append(button);
    tr.insertCell().textContent = format(row.exact);
    tr.insertCell().textContent = format(row.total);
  });
  if (window.katex) katex.render("C_k \\cdot 2^{k+1}", byId("count-formula"));
  scale.addEventListener("change",draw);
  points.addEventListener("change", () => select(selected));
  select(selected);
}

if (typeof module !== "undefined") module.exports = countTrees;
