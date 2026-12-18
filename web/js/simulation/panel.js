"use strict";

// The offline exercise and operator view render the same snapshot.
function mountSimulationPanel(root, actions) {
  const byId = id => root.querySelector("#sim-" + id);
  const names = {
    queued: "queued", assigned: "assigned", running: "running", completed: "completed",
    cancelled: "cancelled", duplicate: "duplicateSubmission",
    claimed: "pickedUp", stopped: "workerStopped", restored: "workerRestored",
    expired: "expiredAssignment", reassigned: "batchReassigned"
  };
  const workerName = id => id ? ui.t("workerLabel") + id.split("-")[1] : "—";

  // Only static markup is used here. Every data value below is written as text.
  root.innerHTML = `
    <div class="sim-heading">
      <div><h2 id="sim-title" data-i18n="workerPanel">Koordinator i radnici</h2><p id="sim-details"></p></div>
      <span class="sim-tag" data-i18n="browserSimulation">Simulacija u pregledniku</span>
    </div>
    <div class="sim-totals" role="status">
      <div data-i18n="state">Stanje<strong id="sim-state"></strong></div>
      <div data-i18n="tick">Korak<strong id="sim-tick"></strong></div>
      <div data-i18n="confirmed">Potvrđeni kandidati<strong id="sim-candidates"></strong></div>
      <div data-i18n="completedBatches">Dovršeni paketi<strong id="sim-batches"></strong></div>
      <div data-i18n="matches">Nalazi<strong id="sim-count"></strong></div>
    </div>
    <div class="sim-buttons">
      <button type="button" id="sim-step" data-i18n="tick">Korak</button>
      <button type="button" class="secondary" id="sim-finish" data-i18n="finish">Završi</button>
      <button type="button" class="danger" id="sim-stop" data-i18n="stopWorker">Zaustavi radnika 1</button>
      <button type="button" class="danger" id="sim-cancel" data-i18n="cancel">Otkaži</button>
      <button type="button" class="secondary" id="sim-replay" data-i18n="replay">Ponovi predaju</button>
    </div>
    <p class="sim-hint" id="sim-hint"></p>
    <div class="sim-grid">
      <section><h3 data-i18n="workers">Radnici</h3>
        <div class="sim-scroll">
          <table aria-label="Simulirani radnici" data-i18n-aria-label="simulatedWorkers">
            <thead><tr><th data-i18n="worker">Radnik</th><th data-i18n="state">Stanje</th><th data-i18n="batch">Paket</th><th data-i18n="checked">Provjereno</th></tr></thead>
            <tbody id="sim-workers"></tbody>
          </table>
        </div>
      </section>
      <section><h3 data-i18n="batches">Paketi</h3>
        <div class="sim-scroll">
          <table aria-label="Stanje paketa" data-i18n-aria-label="batchState">
            <thead><tr><th data-i18n="batch">Paket</th><th data-i18n="state">Stanje</th><th data-i18n="worker">Radnik</th><th data-i18n="attempt">Pokušaj</th><th data-i18n="expressions">Izrazi</th></tr></thead>
            <tbody id="sim-queue"></tbody>
          </table>
        </div>
      </section>
    </div>
    <div id="sim-matches" hidden></div>
    <section id="sim-proof" hidden>
      <h3 id="sim-receipt"></h3>
      <table aria-label="Usporedba prije i poslije ponovljene predaje" data-i18n-aria-label="replayTable">
        <thead><tr><th data-i18n="submission">Predaja</th><th data-i18n="matches">Nalazi</th><th data-i18n="completedBatches">Dovršeni paketi</th></tr></thead>
        <tbody id="sim-comparison"></tbody>
      </table>
    </section>
    <div class="sim-log-title">
      <h3 data-i18n="eventLog">Dnevnik događaja</h3>
      <span data-i18n="stepsLabel">Koraci označavaju redoslijed, ne sekunde.</span>
      <label data-i18n="view">Prikaz <select id="sim-filter">
        <option value="all" data-i18n="allEvents">Svi događaji</option>
        <option value="warning" data-i18n="warnings">Pogreške i upozorenja</option>
        <option value="duplicate" data-i18n="duplicates">Ponovljene predaje</option>
      </select></label>
    </div>
    <div class="sim-scroll sim-log">
      <table aria-label="Dnevnik događaja" data-i18n-aria-label="eventLog">
        <thead><tr><th data-i18n="tick">Korak</th><th data-i18n="batch">Paket</th><th data-i18n="worker">Radnik</th><th data-i18n="attempt">Pokušaj</th><th data-i18n="event">Događaj</th></tr></thead>
        <tbody id="sim-events"></tbody>
      </table>
    </div>`;

  ui.mount(root);
  if (actions.toggle) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "sim-toggle";
    button.className = "secondary";
    button.onclick = actions.toggle;
    byId("step").after(button);
  }
  byId("step").onclick = actions.step;
  byId("finish").onclick = actions.finish;
  if (!actions.stopWorker) byId("stop").onclick = actions.stopFirst;
  byId("cancel").onclick = actions.cancel;
  byId("replay").onclick = actions.replay;

  function addRow(body, values, tone = "") {
    const row = body.insertRow();
    row.className = tone;
    for (const value of values) row.insertCell().textContent = value ?? "—";
  }

  let latest;
  ui.onChange(() => {
    if (!latest) return;
    const log = byId("events").closest(".sim-scroll");
    const scrollTop = log.scrollTop;
    draw(latest);
    log.scrollTop = scrollTop;
  });
  const filter = byId("filter");
  filter.onchange = () => drawEvents(latest);

  function drawEvents(job) {
    if (job.job_id !== latest?.job_id) {
      filter.value = "all";
      filter.length = 3;
      for (const batch of job.batches) filter.add(new Option(batch.batch_id, batch.batch_id));
    }
    latest = job;
    const body = byId("events");
    body.replaceChildren();
    for (const event of job.events) {
      const show = ["all", event.level, event.type, event.batch_id].includes(filter.value);
      if (!show) continue;
      addRow(body, [event.tick, event.batch_id, workerName(event.worker_id),
        event.attempt, ui.t(names[event.type])], event.level);
    }
    if (!body.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 5;
      cell.textContent = filter.value === "all" ? ui.t("noEvents") : ui.t("noFilteredEvents");
    }
    const box = body.closest(".sim-scroll");
    box.scrollTop = box.scrollHeight;
  }

  function draw(job) {
    const active = ["queued", "running"].includes(job.status);
    byId("details").textContent = ui.t("jobDetails", job.job_id, job.input.reference,
      job.input.points, job.input.batch_size);
    byId("state").textContent = job.status === "queued" ? ui.t("ready") : ui.t(names[job.status]);
    if (actions.toggle) {
      byId("toggle").disabled = !active;
      byId("toggle").textContent = active && !job.paused ? ui.t("pause") : ui.t("resume");
      if (job.paused) byId("state").textContent = ui.t("paused");
    }
    byId("tick").textContent = job.tick;
    byId("candidates").textContent = job.completed_candidates + " / " + job.total_candidates;
    byId("batches").textContent = job.completed_batches + " / " + job.total_batches;
    byId("count").textContent = job.matches.length;
    byId("step").disabled = byId("finish").disabled = !active;
    byId("hint").textContent = active ?
      ui.t("stepHint") :
      ui.t("allDone");

    byId("cancel").disabled = !active;
    byId("replay").disabled = job.status !== "completed" || job.matches.length === 0;
    if (job.status === "completed" && !job.matches.length) {
      byId("hint").textContent = ui.t("noFindings");
    }
    if (job.status === "cancelled") {
      byId("hint").textContent = ui.t("cancelledJob");
    }
    byId("proof").hidden = !job.replay;
    if (job.replay) {
      const {batch_id, before, after, outcome} = job.replay;
      const unchanged = before.matches === after.matches && before.completed_batches === after.completed_batches;
      byId("receipt").textContent = batch_id + (outcome === "duplicate" && unchanged ?
        ui.t("countsUnchanged") : ui.t("checkReplay"));
      const body = byId("comparison");
      body.replaceChildren();
      addRow(body, [ui.t("before"), before.matches, before.completed_batches]);
      addRow(body, [ui.t("after"), after.matches, after.completed_batches]);
    }

    // The standalone exercise keeps its original single failure button.
    if (!actions.stopWorker) {
      byId("stop").disabled = !active || !job.workers[0].batch_id || job.workers.length < 2;
    }
    const offline = new Set(job.workers.filter(w => !w.online).map(w => w.worker_id));
    const waiting = job.batches.find(b => b.status === "assigned" && offline.has(b.worker_id));
    if (waiting) {
      byId("hint").textContent = ui.t("workerLoss", waiting.batch_id, waiting.expires, workerName(waiting.worker_id));
    }

    const workers = byId("workers");
    const queue = byId("queue");
    workers.replaceChildren();
    queue.replaceChildren();
    for (const worker of job.workers) {
      const label = !worker.online ? ui.t("offline") : worker.batch_id ? ui.t("working") : ui.t("idle");
      const progress = worker.batch_id ? worker.inspected + " / " + worker.size : "—";
      addRow(workers, [workerName(worker.worker_id), label, worker.batch_id, progress],
        worker.online ? "online" : "offline");
    }
    for (const batch of job.batches) {
      const label = batch.status === "assigned" && offline.has(batch.worker_id) ?
        ui.t("waiting") : ui.t(names[batch.status]);
      addRow(queue, [batch.batch_id, label, workerName(batch.worker_id),
        batch.attempt || "—", batch.size], batch.status);
    }
    const results = byId("matches");
    results.hidden = !job.matches.length;
    results.replaceChildren();
    for (const match of job.matches) {
      const item = document.createElement("p");
      item.textContent = match.expression + " · " + ui.t("numericalMatch") + " · " +
        ui.t("maxErrorLabel") + ui.decimal(match.max_abs_error);
      results.append(item);
    }
    drawEvents(job);
  }

  return {draw};
}
