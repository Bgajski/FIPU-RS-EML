"use strict";

function downloadSimulation(job) {
  const blob = new Blob([JSON.stringify(job, null, 2)], {type: "application/json"});
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = ui.t("jsonPrefix") + job.job_id + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function mountSystem(client) {
  const byId = id => document.getElementById(id);
  const target = byId("system-panel");
  const panel = mountSimulationPanel(target, client.actions);
  const pool = byId("sim-pool");
  const size = byId("sim-size");
  const reset = byId("sim-defaults");
  const labels = {running:"running", completed:"completed", cancelled:"cancelled"};
  for (let i = 1; i <= 22; i++) size.add(new Option(String(i), String(i)));
  const defaults = client.settings();

  function setWorkerSettings({workers, batch_size} = defaults) {
    pool.value = String(workers);
    size.value = String(batch_size);
    configure();
  }
  setWorkerSettings();

  function configure() {
    client.configure({workers: Number(pool.value), batch_size: Number(size.value)});
  }

  // Update the model before the change event reaches the search form listener.
  pool.onchange = size.onchange = configure;
  reset.onclick = () => {
    setWorkerSettings();
    byId("sim-options").dispatchEvent(new Event("change"));
  };

  function drawHistory() {
    const body = byId("job-rows");
    body.replaceChildren();
    byId("job-history").hidden = false;
    for (const job of client.listJobs()) {
      const row = body.insertRow();
      const label = job.paused ? ui.t("paused") : ui.t(labels[job.status]);
      const batches = job.completed_batches + " / " + job.total_batches;
      for (const value of [job.job_id, job.input.reference, job.workers.length, label, batches, job.matches.length]) {
        row.insertCell().textContent = value;
      }
      const exportButton = document.createElement("button");
      exportButton.type = "button";
      exportButton.className = "link-button";
      exportButton.textContent = ui.t("downloadJson");
      exportButton.setAttribute("aria-label", ui.t("downloadJob") + job.job_id);
      exportButton.onclick = () => downloadSimulation(job);
      row.insertCell().append(exportButton);
    }
  }

  ui.onChange(() => {
    if (client.current()) drawHistory();
  });

  client.subscribe(job => {
    if (!job) return;
    byId("system-intro").hidden = true;
    target.hidden = false;
    pool.disabled = size.disabled = reset.disabled = job.status === "running";
    panel.draw(job);
    drawHistory();
  });
  return setWorkerSettings;
}
