"use strict";

function formatNumber(value, digits = 7) {
  if (!Number.isFinite(value)) return "—";
  return ui.decimal(Number(value.toPrecision(digits))).replace(/^-/, "−");
}

function createAnalysis() {
  const byId = id => document.getElementById(id);
  const panel = byId("analysis");
  const open = byId("open-analysis");
  const table = byId("candidate-rows");
  const names = {
    match: "match", outside: "outside", domain: "domain",
    overflow: "overflow", error_range: "errorRange", pending: "pending"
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
    if (item.status === "domain") return ui.t("candidateDomain", x);
    if (item.status === "overflow") return ui.t("candidateOverflow", x);
    if (item.status === "error_range") return ui.t("errorOverflow", x);
    const relation = item.status === "match" ? " < " : " ≥ ";
    const title = item.status === "match" ? ui.t("numericalSentence") : ui.t("exceedsTolerance");
    return title + " " + ui.t("maxErrorLabel") + ui.decimal(item.maximum) +
      relation + ui.decimal(data.tolerance) + ".";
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
    ui.bind(verdict, () => explain(item));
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
      const option = new Option("", String(index));
      ui.bind(option, () => ui.decimal(sample.x).replace(/^-/, "−"));
      picker.add(option);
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
      ui.bind(state, () => ui.t(names[item.status]));
      state.dataset.status = item.status;
    });
    const firstMatch = data.entries.findIndex(entry => entry.status === "match");
    choose(current ?? Math.max(0, firstMatch));
    const list = byId("candidate-list");
    const row = table.rows[selected];
    list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 2);
  }

  ui.onChange(() => {
    if (!data) return;
    const list = byId("sample-list");
    const scrollTop = list.scrollTop;
    drawSampleTable(rows, selectPoint);
    selectPoint(point);
    list.scrollTop = scrollTop;
  });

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
    byId("verdict").replaceChildren();
    data = null;
  }

  return {show, clear, reveal};
}
