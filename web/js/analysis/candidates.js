"use strict";

function formatNumber(value, digits = 7) {
  if (!Number.isFinite(value)) return "—";
  return String(Number(value.toPrecision(digits))).replace(".", ",").replace(/^-/, "−");
}

function createAnalysis() {
  const byId = id => document.getElementById(id);
  const panel = byId("analysis");
  const open = byId("open-analysis");
  const table = byId("candidate-rows");
  const names = {
    match: "Podudaranje", outside: "Izvan praga", domain: "Nije definirano",
    overflow: "Preljev", error_range: "Prevelika pogreška", pending: "Čeka"
  };
  let data;
  let selected;
  let point;
  let rows;
  const comparison = createComparison(selectPoint);
  const picker = byId("point-picker");

  function selectPoint(index) {
    point = index;
    picker.value = String(index);
    const item = data.entries[selected];
    drawExpressionTree(item.tree, data.samples[point].x);
    markSample(point);
    comparison.draw(rows, point, data.tolerance);
  }

  picker.addEventListener("change", () => selectPoint(Number(picker.value)));

  function explain(item) {
    const x = formatNumber(data.samples[item.focus].x);
    if (item.status === "domain") return "Izraz otpada pri x = " + x + " jer argument logaritma nije pozitivan.";
    if (item.status === "overflow") return "Vrijednost izraza pri x = " + x + " prelazi raspon konačnih brojeva.";
    if (item.status === "error_range") return "Pogreška pri x = " + x + " prelazi raspon konačnih brojeva.";
    const relation = item.status === "match" ? " < " : " ≥ ";
    const title = item.status === "match" ? "Numeričko podudaranje na uzorkovanim točkama." : "Izraz je izvan tolerancije.";
    return title + " Najveća pogreška " + String(item.maximum).replace(".", ",") +
      relation + String(data.tolerance).replace(".", ",") + ".";
  }

  function choose(index) {
    const item = data.entries[index];
    if (!item || item.status === "pending") return;
    selected = index;
    for (const button of table.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.index) === index));
    }
    byId("selected-expression").textContent = item.tree.expression;
    const verdict = byId("verdict");
    verdict.textContent = explain(item);
    verdict.dataset.status = item.status;
    rows = sampleValues(item.tree, data.samples);
    drawSampleTable(rows, selectPoint);
    const origin = data.samples.findIndex(sample => sample.x === 0);
    selectPoint(item.maximum === 0 && origin >= 0 ? origin : item.focus);
  }

  function show(snapshot, current) {
    data = snapshot;
    picker.replaceChildren();
    data.samples.forEach((sample, index) => {
      picker.add(new Option(String(sample.x).replace(".", ",").replace(/^-/, "−"), String(index)));
    });
    panel.hidden = open.hidden = false;
    byId("candidate-count").textContent = "(" + data.entries.length + ")";
    table.replaceChildren();
    data.entries.forEach((item, index) => {
      const row = table.insertRow();
      row.insertCell().textContent = "B-" + String(item.batch).padStart(3, "0");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = index;
      button.textContent = item.tree.expression;
      button.disabled = item.status === "pending";
      button.addEventListener("click", () => choose(index));
      row.insertCell().append(button);
      const state = row.insertCell();
      state.textContent = names[item.status];
      state.dataset.status = item.status;
    });
    const firstMatch = data.entries.findIndex(entry => entry.status === "match");
    choose(current ?? Math.max(0, firstMatch));
    const list = byId("candidate-list");
    const row = table.rows[selected];
    list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 2);
  }

  function reveal() {
    byId("analysis-title").focus({preventScroll: true});
    panel.scrollIntoView({block: "start"});
  }

  open.addEventListener("click", reveal);
  byId("back-to-form").addEventListener("click", () => {
    const field = byId("reference");
    (field.hidden ? byId("reference-choice") : field).focus({preventScroll: true});
    window.scrollTo(0, 0);
  });

  function clear() {
    panel.hidden = open.hidden = true;
    table.replaceChildren();
    data = null;
  }

  return {show, clear, reveal};
}
