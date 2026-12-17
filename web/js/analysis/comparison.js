"use strict";

// Begin a new line after each undefined point instead of bridging the gap.
function samplePath(values, xAt, yAt) {
  let segment = false;
  let path = "";
  values.forEach((value, i) => {
    if (!Number.isFinite(value)) {
      segment = false;
      return;
    }
    path += (segment ? "L" : "M") + xAt(i) + " " + yAt(value);
    segment = true;
  });
  return path;
}

function createComparison(selectPoint) {
  const svg = document.getElementById("comparison-plot");
  const values = document.getElementById("value-plot");
  const errors = document.getElementById("error-plot");
  let showErrors = false;
  let current = 0;
  values.addEventListener("click", () => { showErrors = false; selectPoint(current); });
  errors.addEventListener("click", () => { showErrors = true; selectPoint(current); });

  function draw(rows, index, tolerance) {
    current = index;
    svg.replaceChildren();
    values.setAttribute("aria-pressed", String(!showErrors));
    errors.setAttribute("aria-pressed", String(showErrors));
    document.getElementById("first-series").textContent = showErrors ? "Apsolutna pogreška" : "Referentna funkcija";
    document.getElementById("second-series").textContent = showErrors ? "Tolerancija" : "Kandidat";
    const primary = rows.map(row => showErrors ? row.error : row.reference);
    const secondary = rows.map(row => showErrors ? tolerance : row.value);
    const finite = [...primary, ...secondary].filter(Number.isFinite);
    const low = showErrors ? 0 : Math.min(...finite);
    let high = Math.max(...finite);
    const min = low === high ? Math.min(low, 0) : low;
    if (high === min) high = 1;
    // Divide first to avoid overflow when finite values have opposite signs.
    const scale = Math.max(Math.abs(min), Math.abs(high));
    const xAt = i => 91 + i * 466 / (rows.length - 1);
    const yAt = y => 17 + 168 * (high / scale - y / scale) / (high / scale - min / scale);
    const line = (x1, y1, x2, y2, stroke) => addSvg(svg, "line", {x1,y1,x2,y2,stroke});
    const label = (x, y, value, anchor) => addSvg(svg, "text", {x,y,"text-anchor": anchor}, formatNumber(value, 4));
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const y = 17 + 168 * t;
      line(91, y, 557, y, "#d5dfe6");
      label(80, y + 5, high * (1 - t) + min * t, "end");
    }
    const last = rows.length - 1;
    for (let i = 0; i <= Math.min(4, last); i++) {
      const at = Math.round(i * last / Math.min(4, last));
      label(xAt(at), 209, rows[at].x, "middle");
    }
    addSvg(svg, "text", {x: 594, y: 209, "text-anchor": "end", "font-style": "italic"}, "x");
    line(xAt(index), 9, xAt(index), 190, "#8ca2ac");
    addSvg(svg, "path", {d:samplePath(primary,xAt,yAt), fill:"none", stroke:"#00618c", "stroke-width":2.5});
    addSvg(svg, "path", {d:samplePath(secondary,xAt,yAt), fill:"none", stroke:"#a9790d",
      "stroke-width":2.3, "stroke-dasharray":"7 5"});
    const radius = rows.length > 35 ? 1.7 : 3.4;
    rows.forEach((row, i) => {
      if (Number.isFinite(primary[i])) {
        addSvg(svg, "circle", {cx:xAt(i), cy:yAt(primary[i]), r:i === index ? 5 : radius, fill:"#00618c"});
      }
      if (!showErrors && Number.isFinite(secondary[i])) {
        addSvg(svg, "circle", {cx:xAt(i), cy:yAt(secondary[i]), r:i === index ? 8 : radius+2,
          fill:"none", stroke:"#aa790a", "stroke-width":2});
      }
      const dx = 466 / last;
      const area = addSvg(svg, "rect", {x: Math.max(86,xAt(i)-dx/2), y:5,
        width: Math.min(562,xAt(i)+dx/2)-Math.max(86,xAt(i)-dx/2), height:187,
        fill:"transparent", class:"hit-area","data-point":i});
      addSvg(area, "title", {}, "x = " + formatNumber(row.x) + " · pogreška " + formatNumber(row.error));
      area.addEventListener("click", () => selectPoint(i));
    });
    const here = rows[index];
    const note = showErrors ? "Tolerancija " + formatNumber(tolerance) :
      "Crte povezuju samo uzorkovane točke.";
    document.getElementById("plot-note").textContent = "x = " + formatNumber(here.x) +
      " · pogreška " + formatNumber(here.error) + " · " + note;
    svg.setAttribute("aria-label", showErrors ? "Apsolutna pogreška i prag tolerancije. Vrijednosti su u tablici." :
      "Referentna funkcija i kandidat u točkama iz tablice.");
  }
  return {draw};
}

if (typeof module !== "undefined") module.exports = samplePath;
