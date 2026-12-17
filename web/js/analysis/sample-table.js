"use strict";

// Recompute all rows only for the selected tree. Search itself stops on the first invalid point.
function sampleValues(tree, samples) {
  const engine = typeof module === "undefined" ? localEngine : require("../local-engine.js");
  return samples.map(({x, y}) => {
    const {value, reason} = engine.evaluate(tree, x);
    const error = reason ? null : Math.abs(value - y);
    return {x, reference: y, value, error: Number.isFinite(error) ? error : null};
  });
}

function drawSampleTable(rows, selectPoint) {
  const body = document.getElementById("point-rows");
  body.replaceChildren();
  const labels = rows.map(row => formatNumber(row.x));
  const distinct = new Set(labels).size === rows.length;
  rows.forEach((point, index) => {
    const tr = body.insertRow();
    const button = document.createElement("button");
    button.type = "button";
    button.title = String(point.x).replace(".", ",");
    button.textContent = distinct ? labels[index] : button.title;
    button.addEventListener("click", () => selectPoint(index));
    tr.insertCell().append(button);
    for (const number of [point.reference, point.value, point.error]) {
      const cell = tr.insertCell();
      cell.textContent = formatNumber(number);
      cell.title = number === null ? "Nema konačne vrijednosti" : String(number).replace(".", ",");
      if (number === null) cell.className = "missing";
    }
  });
}

function markSample(index) {
  const list = document.getElementById("sample-list");
  const body = document.getElementById("point-rows");
  Array.from(body.rows).forEach((row, i) => {
    row.querySelector("button").setAttribute("aria-pressed", String(i === index));
  });
  const row = body.rows[index];
  const headHeight = list.querySelector("thead").offsetHeight;
  if (row.offsetTop < list.scrollTop + headHeight ||
      row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = row.offsetTop - list.clientHeight / 2;
  }
}

if (typeof module !== "undefined") module.exports = sampleValues;
