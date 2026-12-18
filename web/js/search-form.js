"use strict";

function mountSearchForm(client, simulation = null, {setWorkerSettings, showWorkEstimate} = {}) {
  const byId = id => document.getElementById(id);
  const form = byId("settings");
  const fields = form.elements;
  const submit = form.querySelector('[type="submit"]');
  const reset = form.querySelector('[type="reset"]');
  const progress = byId("progress");
  const matches = byId("matches");
  const limits = client.limits;
  const batchSize = 3;
  const statusNames = {
    queued: "queued", running: "running", completed: "completed",
    cancelled: "cancelled", failed: "failed"
  };
  const decimal = value => ui.decimal(value).replace(/^-/, "−");
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const remote = client.mode === "http";
  let busy = false;
  const analysis = createAnalysis();
  const stepStart = byId("step-start");
  const stepControls = byId("step-controls");
  const stepResult = byId("step-result");
  stepStart.hidden = !client.startSteps;
  const execution = byId("execution");
  const useSimulation = () => Boolean(simulation) && !remote && execution.value === "simulation";
  execution.closest("label").hidden = !simulation || remote;

  if (remote) {
    ui.bind(byId("mode"), () => ui.t("online"));
    ui.bind(byId("system-mode"), () => ui.t("onlineNote"));
  }
  fields.points.max = limits.points;
  fields.operators.max = limits.operators;
  const guidance = mountSearchGuidance(form, limits);

  function readInput() {
    return {
      reference: fields.reference.value.trim(),
      from: parseDecimal(fields.from.value),
      to: parseDecimal(fields.to.value),
      points: fields.points.valueAsNumber,
      operators: fields.operators.valueAsNumber,
      tolerance: parseDecimal(fields.tolerance.value),
      batch_size: useSimulation() ? simulation.settings().batch_size : batchSize
    };
  }

  function drawFormula(name) {
    const node = byId("reference-formula");
    const reference = referenceFunctions.get(name);
    node.textContent = reference ? "f(x) = " + name : "f(x) = …";
    if (reference && window.katex) {
      // Only fixed TeX from the allowlist reaches the renderer.
      katex.render("f(x) = \\textcolor{#f4d978}{" + reference.tex + "}", node);
    }
  }

  function drawSamples(samples) {
    const list = byId("samples");
    list.replaceChildren();
    byId("sample-count").textContent = samples.length > 5 ? "(" + samples.length + ")" : "";
    const short = samples.map(point => decimal(Number(point.x.toPrecision(10))));
    const distinct = new Set(short).size === samples.length;
    samples.forEach((point, index) => {
      const item = document.createElement("li");
      item.title = decimal(point.x);
      item.textContent = distinct ? short[index] : item.title;
      list.append(item);
    });
  }

  // Keep the last validation result. Changing language must not reset a search.
  let currentForm;
  function describeForm() {
    const {input, result} = currentForm;
    guidance.draw(input, result);
    picker.describe(input);
    drawSamples(result.samples || []);
  }
  ui.onChange(describeForm);

  function updateForm() {
    analysis.clear();
    const simulated = useSimulation();
    byId("open-system").hidden = true;
    byId("sim-instructions").hidden = !simulated;
    if (simulated) {
      const {workers, batch_size} = simulation.settings();
      ui.bind(byId("sim-summary"), () => ui.t("simulationSettings", workers, batch_size));
    }
    if (!remote) ui.bind(byId("mode"), () => simulated ? ui.t("simMode") : ui.t("local"));
    ui.bind(stepStart, () => simulated ? ui.t("firstStep") : ui.t("steps"));
    stepResult.hidden = stepControls.hidden = true;
    const input = readInput();
    const result = planSearch(input, limits, !remote);
    currentForm = {input, result};
    describeForm();
    drawFormula(input.reference);
    ui.bind(byId("status"), () => result.error ? ui.t("checkInput") : ui.t("ready"));
    byId("summary").textContent = "";
    progress.hidden = true;
    ui.bind(matches, () => result.error ? ui.t("fixInput") : ui.t("startHint"));
    stepStart.disabled = submit.disabled = Boolean(result.error) || busy;
    return result.error ? null : input;
  }

  function drawMatches(items) {
    matches.replaceChildren();
    if (!items.length) ui.bind(matches, () => ui.t("noMatches"));
    for (const item of items) {
      const row = document.createElement("article");
      const expression = document.createElement("code");
      expression.textContent = item.expression;
      const label = document.createElement("span");
      ui.bind(label, () => ui.t("numericalMatch"));
      const error = document.createElement("strong");
      ui.bind(error, () => ui.t("maxErrorLabel") + decimal(item.max_abs_error));
      row.append(expression, label, error);
      matches.append(row);
    }
  }

  function drawJob(job, selection, source = client) {
    ui.bind(byId("status"), () => job.paused ? ui.t("paused") : ui.t(statusNames[job.status]));
    ui.bind(byId("summary"), () => ui.t("candidateLabel") + job.completed_candidates + "/" + job.total_candidates +
      ui.t("batchLabel") + job.completed_batches + "/" + job.total_batches);
    progress.max = job.total_candidates || 1;
    progress.value = job.completed_candidates;
    progress.hidden = !["queued", "running"].includes(job.status);
    if (job.status === "completed") {
      drawMatches(job.matches);
      if (source.getAnalysis) analysis.show(source.getAnalysis(job.job_id), selection);
    }
    if (job.status === "cancelled") ui.bind(matches, () => ui.t("searchCancelled"));
    if (job.status === "failed") ui.bind(matches, () => ui.t("searchFailed"));
  }

  async function followJob(id, tolerance) {
    if (typeof id !== "string" || !id) throw new Error("invalid_job_id");
    while (true) {
      const job = await client.getJob(id);
      if (job.job_id !== id || !Object.hasOwn(statusNames, job.status)) throw new Error("invalid_job");
      const counts = [job.total_candidates, job.completed_candidates, job.total_batches, job.completed_batches];
      if (!counts.every(n => Number.isSafeInteger(n) && n >= 0) ||
          job.completed_candidates > job.total_candidates || job.completed_batches > job.total_batches) {
        throw new Error("invalid_progress");
      }
      if (job.status === "completed") {
        const finished = job.completed_candidates === job.total_candidates &&
          job.completed_batches === job.total_batches;
        const valid = Array.isArray(job.matches) && job.matches.every(match =>
          typeof match.expression === "string" && match.expression.length > 0 &&
          Number.isFinite(match.max_abs_error) && match.max_abs_error >= 0 &&
          match.max_abs_error < tolerance
        );
        if (!finished || !valid) throw new Error("invalid_result");
      }
      drawJob(job);
      if (!["queued", "running"].includes(job.status)) return;
      // Poll sequentially. Never start a second request while the first is pending.
      await wait(remote ? 500 : 16);
    }
  }

  function lockForm(locked) {
    busy = locked;
    stepStart.disabled = submit.disabled = reset.disabled = form.querySelector("fieldset").disabled = locked;
    byId("scenario-controls").disabled = locked;
    form.setAttribute("aria-busy", String(locked));
  }

  // Both views subscribe to the same job. Changing a tab has no effect on the clock.
  async function simulate(input, manual) {
    lockForm(true);
    byId("open-system").hidden = false;
    ui.bind(matches, () => ui.t("waitingFirst"));
    const unsubscribe = simulation.subscribe(job => {
      if (!job) return;
      drawJob(job, undefined, simulation);
      if (job.status !== "completed" && job.matches.length) drawMatches(job.matches);
      if (!["queued", "running"].includes(job.status)) {
        unsubscribe();
        lockForm(false);
      }
    });
    try {
      await simulation.createJob(input, {manual});
      if (manual) window.location.hash = "system";
    } catch (error) {
      unsubscribe();
      lockForm(false);
      byId("open-system").hidden = true;
      ui.bind(byId("status"), () => ui.t("failed"));
      ui.bind(matches, () => ui.t("failedSimulation"));
      console.error(error);
    }
  }

  let session;

  function renderStep(job, selectLast = true) {
    drawJob(job, selectLast ? job.total_candidates - 1 : undefined);
    if (job.status === "running") {
      const data = client.getAnalysis(job.job_id);
      const current = data.entries[data.cursor - 1];
      analysis.show(data, data.cursor - 1);
      const batches = job.completed_batches + "/" + job.total_batches;
      const count = data.cursor + "/" + job.total_candidates;
      ui.bind(byId("step-counter"), () => ui.t("stepNumber") + count + " · " + current.tree.expression);
      ui.bind(byId("step-progress"), () => ui.t("completedLabel") + batches + ui.t("confirmedMatches") + job.matches.length);
      ui.bind(byId("summary"), () => ui.t("checkedLabel") + count + ui.t("batchLabel") + batches);
      progress.value = data.cursor;
      if (job.matches.length) drawMatches(job.matches);
      else ui.bind(matches, () => ui.t("pendingMatches"));
      stepControls.hidden = false;
      return;
    }

    session = null;
    stepControls.hidden = true;
    lockForm(false);
    if (job.status === "cancelled") {
      analysis.clear();
      stepStart.focus({preventScroll: true});
      window.scrollTo(0, 0);
      return;
    }
    ui.bind(stepResult, () => ui.t("searchComplete") + job.completed_candidates +
      ui.t("doneLabel") + job.completed_batches + ui.t("confirmedMatches") + job.matches.length);
    stepResult.hidden = false;
    stepResult.focus({preventScroll: true});
  }

  stepStart.addEventListener("click", () => {
    if (busy || stepStart.hidden) return;
    const input = updateForm();
    if (!input) return;
    if (useSimulation()) return simulate(input, true);
    session = client.startSteps(input);
    lockForm(true);
    renderStep(session.next());
    analysis.reveal();
    byId("next-step").focus({preventScroll: true});
  });

  byId("next-step").addEventListener("click", () => {
    if (session) renderStep(session.next());
  });
  byId("finish-steps").addEventListener("click", () => {
    if (session) renderStep(session.finish(), false);
  });
  byId("cancel-steps").addEventListener("click", () => {
    if (session) renderStep(session.cancel());
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    const input = updateForm();
    if (!input) return;
    if (useSimulation()) return simulate(input, false);
    lockForm(true);
    ui.bind(byId("status"), () => ui.t("starting"));
    ui.bind(matches, () => ui.t("searchRunning"));
    try {
      const job = await client.createJob(input);
      await followJob(job.job_id, input.tolerance);
    } catch (error) {
      ui.bind(byId("status"), () => ui.t("failed"));
      byId("summary").textContent = "";
      progress.hidden = true;
      ui.bind(matches, () => remote ? ui.t("connectionError") :
        ui.t("localError"));
      console.error(error);
    } finally {
      lockForm(false);
    }
  });

  const picker = mountReferencePicker(form, updateForm);
  const supportsScenarios = simulation && !remote && setWorkerSettings;
  function loadSearch({input, execution: settings}) {
    picker.load(input);
    execution.value = "simulation";
    setWorkerSettings(settings);
    updateForm();
  }
  const scenarios = mountScenarios(supportsScenarios ? loadSearch : null, showWorkEstimate);
  byId("sim-options").addEventListener("change", () => {
    scenarios.clear();
    if (useSimulation() && !busy) updateForm();
  });
  form.addEventListener("input", () => {
    scenarios.clear();
    updateForm();
  });
  form.addEventListener("reset", () => requestAnimationFrame(() => {
    picker.reset();
    ui.numericInputs();
    scenarios.clear();
    if (supportsScenarios) setWorkerSettings();
    updateForm();
  }));
  if (window.katex) katex.render("E(a,b) = \\exp(a) - \\ln(b)", byId("definition"));
  updateForm();
}
