"use strict";

// The offline exercise and operator view render the same snapshot.
function mountSimulationPanel(root, actions) {
  const byId = id => root.querySelector("#sim-" + id);
  const names = {
    queued: "Na čekanju", assigned: "U obradi", running: "U tijeku", completed: "Dovršeno",
    cancelled: "Otkazano", duplicate: "Ponovljena predaja zanemarena",
    claimed: "Paket preuzet", stopped: "Radnik zaustavljen prije predaje",
    expired: "Dodjela istekla", reassigned: "Paket ponovno dodijeljen"
  };
  const workerName = id => id ? "Radnik " + id.split("-")[1] : "—";

  // Only static markup is used here. Every data value below is written as text.
  root.innerHTML = `
    <div class="sim-heading">
      <div><h2 id="sim-title">Koordinator i radnici</h2><p id="sim-details"></p></div>
      <span class="sim-tag">Simulacija u pregledniku</span>
    </div>
    <div class="sim-totals" role="status">
      <div>Stanje<strong id="sim-state"></strong></div>
      <div>Korak<strong id="sim-tick"></strong></div>
      <div>Potvrđeni kandidati<strong id="sim-candidates"></strong></div>
      <div>Dovršeni paketi<strong id="sim-batches"></strong></div>
      <div>Nalazi<strong id="sim-count"></strong></div>
    </div>
    <div class="sim-buttons">
      <button type="button" id="sim-step">Korak</button>
      <button type="button" class="secondary" id="sim-finish">Završi</button>
      <button type="button" class="danger" id="sim-stop">Zaustavi radnika 1</button>
      <button type="button" class="danger" id="sim-cancel">Otkaži</button>
      <button type="button" class="secondary" id="sim-replay">Ponovi predaju</button>
    </div>
    <p class="sim-hint" id="sim-hint"></p>
    <div class="sim-grid">
      <section><h3>Radnici</h3>
        <div class="sim-scroll">
          <table aria-label="Simulirani radnici">
            <thead><tr><th>Radnik</th><th>Stanje</th><th>Paket</th><th>Provjereno</th></tr></thead>
            <tbody id="sim-workers"></tbody>
          </table>
        </div>
      </section>
      <section><h3>Paketi</h3>
        <div class="sim-scroll">
          <table aria-label="Stanje paketa">
            <thead><tr><th>Paket</th><th>Stanje</th><th>Radnik</th><th>Pokušaj</th><th>Izrazi</th></tr></thead>
            <tbody id="sim-queue"></tbody>
          </table>
        </div>
      </section>
    </div>
    <div id="sim-matches" hidden></div>
    <section id="sim-proof" hidden>
      <h3 id="sim-receipt"></h3>
      <table aria-label="Usporedba prije i poslije ponovljene predaje">
        <thead><tr><th>Predaja</th><th>Nalazi</th><th>Dovršeni paketi</th></tr></thead>
        <tbody id="sim-comparison"></tbody>
      </table>
    </section>
    <div class="sim-log-title">
      <h3>Dnevnik događaja</h3>
      <span>Koraci označavaju redoslijed, ne sekunde.</span>
      <label>Prikaz <select id="sim-filter">
        <option value="all">Svi događaji</option>
        <option value="warning">Pogreške i upozorenja</option>
        <option value="duplicate">Ponovljene predaje</option>
      </select></label>
    </div>
    <div class="sim-scroll sim-log">
      <table aria-label="Dnevnik događaja">
        <thead><tr><th>Korak</th><th>Paket</th><th>Radnik</th><th>Pokušaj</th><th>Događaj</th></tr></thead>
        <tbody id="sim-events"></tbody>
      </table>
    </div>`;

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
  byId("stop").onclick = actions.stopFirst;
  byId("cancel").onclick = actions.cancel;
  byId("replay").onclick = actions.replay;

  function addRow(body, values, tone = "") {
    const row = body.insertRow();
    row.className = tone;
    for (const value of values) row.insertCell().textContent = value ?? "—";
  }

  let latest;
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
        event.attempt, names[event.type]], event.level);
    }
    if (!body.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 5;
      cell.textContent = filter.value === "all" ? "Još nema događaja." : "Nema događaja za odabrani prikaz.";
    }
    const box = body.closest(".sim-scroll");
    box.scrollTop = box.scrollHeight;
  }

  function draw(job) {
    const active = ["queued", "running"].includes(job.status);
    byId("details").textContent = job.job_id + "  ·  " + job.input.reference +
      "  ·  Broj točaka " + job.input.points + "  ·  Veličina paketa " + job.input.batch_size;
    byId("state").textContent = job.status === "queued" ? "Spremno" : names[job.status];
    if (actions.toggle) {
      byId("toggle").disabled = !active;
      byId("toggle").textContent = active && !job.paused ? "Pauziraj" : "Nastavi automatski";
      if (job.paused) byId("state").textContent = "Pauzirano";
    }
    byId("tick").textContent = job.tick;
    byId("candidates").textContent = job.completed_candidates + " / " + job.total_candidates;
    byId("batches").textContent = job.completed_batches + " / " + job.total_batches;
    byId("count").textContent = job.matches.length;
    byId("step").disabled = byId("finish").disabled = !active;
    byId("hint").textContent = active ?
      "U svakom koraku radnik preuzima paket, provjerava jedan izraz ili predaje rezultat." :
      "Svi su paketi dovršeni. Svaki je paket uračunat samo jednom.";

    byId("cancel").disabled = !active;
    byId("replay").disabled = job.status !== "completed" || job.matches.length === 0;
    if (job.status === "completed" && !job.matches.length) {
      byId("hint").textContent = "Nema nalaza. Ponovna predaja zahtijeva paket s barem jednim nalazom.";
    }
    if (job.status === "cancelled") {
      byId("hint").textContent = "Posao je otkazan. Ostaju samo već potvrđeni paketi i nalazi.";
    }
    byId("proof").hidden = !job.replay;
    if (job.replay) {
      const {batch_id, before, after, outcome} = job.replay;
      const unchanged = before.matches === after.matches && before.completed_batches === after.completed_batches;
      byId("receipt").textContent = batch_id + (outcome === "duplicate" && unchanged ?
        " · Ponovljena predaja nije promijenila brojače" : " · Provjeri ponovljenu predaju");
      const body = byId("comparison");
      body.replaceChildren();
      addRow(body, ["Prije", before.matches, before.completed_batches]);
      addRow(body, ["Poslije", after.matches, after.completed_batches]);
    }

    const first = job.workers[0];
    byId("stop").disabled = !active || !first.batch_id || job.workers.length < 2;
    const waiting = job.batches.find(b => b.worker_id === first.worker_id && b.status === "assigned");
    if (!first.online && waiting) {
      byId("hint").textContent = "Radnik 1 je zaustavljen. Dodjela paketa " + waiting.batch_id +
        " istječe u koraku " + waiting.expires + ". Prati isti paket u dnevniku.";
    }

    const workers = byId("workers");
    const queue = byId("queue");
    workers.replaceChildren();
    queue.replaceChildren();
    for (const worker of job.workers) {
      const label = !worker.online ? "Zaustavljen" : worker.batch_id ? "Radi" : "Slobodan";
      const progress = worker.batch_id ? worker.inspected + " / " + worker.size : "—";
      addRow(workers, [workerName(worker.worker_id), label, worker.batch_id, progress]);
    }
    for (const batch of job.batches) {
      const label = batch === waiting && !first.online ? "Čeka istek" : names[batch.status];
      addRow(queue, [batch.batch_id, label, workerName(batch.worker_id),
        batch.attempt || "—", batch.size], batch.status);
    }
    const results = byId("matches");
    results.hidden = !job.matches.length;
    results.replaceChildren();
    for (const match of job.matches) {
      const item = document.createElement("p");
      item.textContent = match.expression + " · Numeričko podudaranje na uzorkovanim točkama · " +
        "Najveća pogreška " + String(match.max_abs_error).replace(".", ",");
      results.append(item);
    }
    drawEvents(job);
  }

  return {draw};
}
