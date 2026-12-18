"use strict";

// Keep the lab inputs unchanged. Only the invalid examples need a second interval.
const scenarioCorrections = {
  "equal-bounds": {field: "to", value: 2},
  "invalid-log": {field: "from", value: 0.5},
  "reference-overflow": {field: "to", value: 709.5}
};

function buildScenarios(labCases, logPreset, includeEstimate) {
  const planPool = typeof module === "undefined" ? planWorkers : require("../simulation/worker-plan.js");
  const cases = [...labCases, {
    id: "no-match", number: "14",
    input: {reference: "ln(x)", ...logPreset},
    execution: {workers: 2, batch_size: 3}
  }];
  const examples = cases.map(example => {
    const correction = scenarioCorrections[example.id];
    const recommended = {...example.input};
    if (correction) recommended[correction.field] = correction.value;
    // Keep the original lab fixtures reproducible. Only the UI chooses the pool.
    const plan = planPool(recommended.operators, example.execution.batch_size);
    const execution = {...example.execution, workers: plan.workers};
    return {...example, execution, correction, recommended, plan};
  });
  if (includeEstimate) {
    examples.push({
      id: "large-estimate", number: "15",
      estimate: {...(typeof module === "undefined" ? searchLimits : require("../search-limits.js").searchLimits).benchmark}
    });
  }
  return examples;
}

// The same function can have different presets for different teaching goals.
function scenarioState(example, input, execution) {
  if (example.estimate) return "estimate";
  if (input.reference !== example.input.reference || !execution) return "inactive";
  if (execution.workers !== example.execution.workers ||
      execution.batch_size !== example.execution.batch_size) return "custom";
  const matches = values => Object.keys(values).every(key => input[key] === values[key]);
  if (matches(example.input)) return "original";
  return matches(example.recommended) ? "corrected" : "custom";
}

function mountScenarios(loadSearch, showWorkEstimate) {
  const byId = id => document.getElementById(id);
  const menu = byId("scenario");
  const button = byId("load-scenario");
  const state = byId("scenario-state");
  const guide = byId("scenario-guide");
  const preview = byId("scenario-settings");
  const action = byId("apply-scenario-preset");
  const examples = buildScenarios(offlineScenarios, referenceFunctions.get("ln(x)").preset, showWorkEstimate);
  const selected = () => examples.find(item => item.id === menu.value);
  const decimal = value => ui.decimal(value).replace(/^-/, "−");
  let loaded = false;

  if (!loadSearch) byId("scenario-controls").hidden = true;
  const placeholder = new Option("", "", true, true);
  ui.bind(placeholder, () => ui.t("chooseExample"));
  menu.add(placeholder);
  for (const example of examples) {
    const option = new Option("", example.id);
    ui.bind(option, () => example.number + " · " + ui.t("example." + example.id));
    menu.add(option);
  }

  function showSettings({recommended, execution, plan, id, correction}) {
    const {reference, from, to, points, operators, tolerance} = recommended;
    byId("suggested-reference").textContent = reference;
    byId("suggested-interval").textContent = decimal(from) + " ≤ x ≤ " + decimal(to);
    byId("suggested-points").textContent = points;
    byId("suggested-operators").textContent = operators;
    byId("suggested-tolerance").textContent = ui.decimal(tolerance);
    byId("suggested-workers").textContent = execution.workers;
    byId("suggested-batch").textContent = execution.batch_size;
    const key = id === "worker-loss" ? "lossPlan" : id === "cancel-and-reset" ? "cancelPlan" :
      correction ? "correctedPlan" : plan.batches === 1 ? "singlePlan" : "casePlan";
    byId("scenario-worker-reason").textContent = ui.t(key, plan.batches, plan.minimum);
  }

  function draw() {
    const example = selected();
    const status = loaded ? currentState(example) : "preview";
    if (status === "inactive") return reset();
    byId("function-preset").hidden = loaded;
    byId("scenario-preset").hidden = !loaded;
    preview.hidden = !example?.recommended;
    byId("scenario-worker-plan").hidden = preview.hidden;
    button.disabled = !example;
    button.textContent = ui.t(example?.estimate ? "openChart" : "loadExample");
    state.textContent = "";
    if (!example || example.estimate) {
      guide.textContent = ui.t(example ? "guide." + example.id : "exampleIntro");
      return;
    }
    showSettings(example);
    if (!loaded) {
      state.textContent = ui.t("previewSettings");
      guide.textContent = ui.t((example.correction ? "preview." : "guide.") + example.id);
      return;
    }

    const original = status === "original";
    const needsFix = original && example.correction;
    const custom = status === "custom";
    state.textContent = ui.t(original ? "exampleLoaded" : custom ? "custom" : "exampleCorrected");
    if (!original) button.textContent = ui.t("restoreExample");
    byId("scenario-source").textContent = ui.t(custom || needsFix ? "exampleNumber" : "presetNumber", example.number);
    action.hidden = !needsFix && !custom;
    byId("edit-scenario-preset").hidden = !action.hidden;
    if (custom) {
      action.textContent = ui.t("restoreRecommendation");
      guide.textContent = ui.t("settingsChanged", example.number);
    } else if (needsFix) {
      const {field, value} = example.correction;
      action.textContent = ui.t("correctEndpoint", ui.t(field), decimal(value));
      guide.textContent = ui.t("guide." + example.id, decimal(value));
    } else {
      guide.textContent = ui.t((original ? "guide." : "corrected.") + example.id);
    }
  }

  // Read only to compare against the preset. The form still owns validation and job creation.
  function currentState(example) {
    const input = {reference: byId("reference").value.trim()};
    for (const key of ["from", "to", "points", "operators", "tolerance"]) {
      input[key] = parseDecimal(byId(key).value);
    }
    const execution = byId("execution").value === "simulation" ? {
      workers: Number(byId("sim-pool").value), batch_size: Number(byId("sim-size").value)
    } : null;
    return scenarioState(example, input, execution);
  }

  function reset() {
    loaded = false;
    menu.selectedIndex = 0;
    draw();
  }

  // The form calls clear on edits. Drop the old outcome, but retain the example
  // so its settings can be restored while the same function and mode are in use.
  function clear() {
    if (loaded) draw();
  }

  menu.addEventListener("change", () => {
    loaded = false;
    draw();
  });
  button.addEventListener("click", () => {
    const example = selected();
    if (example.estimate) return showWorkEstimate(example.estimate);
    loadSearch(example);
    loaded = true;
    draw();
  });
  action.addEventListener("click", () => {
    const example = selected();
    loadSearch({input: example.recommended, execution: example.execution});
    draw();
    byId(example.correction?.field || "from").focus();
  });
  byId("edit-scenario-preset").addEventListener("click", () => byId("from").select());
  byId("settings").addEventListener("reset", reset);
  ui.onChange(draw);
  draw();
  return {clear};
}

if (typeof module !== "undefined") module.exports = {buildScenarios, scenarioState};
