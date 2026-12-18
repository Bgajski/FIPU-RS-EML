"use strict";

// Only the settings for the next job are editable. A manual selection stays pinned
// until the user restores automatic selection or loads a recommended preset.
function mountPoolSettings(client) {
  const byId = id => document.getElementById(id);
  const pool = byId("sim-pool");
  const size = byId("sim-size");
  const auto = byId("pool-auto");
  const reset = byId("sim-defaults");
  const restore = byId("use-worker-plan");
  const options = byId("sim-options");
  const defaults = client.settings();
  const operators = byId("operators");
  let plan;
  let locked = false;

  for (let n = 1; n <= createSimulation.capacity; n++) {
    pool.add(new Option(String(n), String(n)));
  }
  for (let n = 1; n <= 22; n++) size.add(new Option(String(n), String(n)));

  function describe() {
    const workers = Number(pool.value);
    const scheduled = byId("worker-estimate");
    const note = byId("worker-reason");
    const summary = byId("search-worker-note");
    restore.hidden = auto.checked || !plan;
    byId("pool-advice").dataset.manual = String(!auto.checked);
    if (!plan) {
      scheduled.textContent = ui.t("planUnavailable");
      note.textContent = summary.textContent = "";
      return;
    }
    const current = plan.steps[workers - 1];
    scheduled.textContent = ui.t("poolOverview", plan.workers, plan.candidates, plan.batches, plan.minimum);
    summary.textContent = auto.checked ? ui.t("automaticPlan", plan.batches, current) :
      ui.t("manualPlan", plan.workers, current);
    if (workers > plan.batches) {
      note.textContent = ui.t("poolSurplus", workers - plan.batches, current);
    } else if (current > plan.minimum) {
      note.textContent = ui.t("poolSlower", current, plan.minimum);
    } else if (workers > plan.workers) {
      note.textContent = ui.t("poolTie", plan.workers, current);
    } else {
      note.textContent = ui.t("poolRule");
    }
  }

  function sync() {
    if (locked) return;
    const k = operators.valueAsNumber;
    const batch_size = Number(size.value);
    plan = Number.isInteger(k) && k >= 0 && k <= client.limits.operators ?
      planWorkers(k, batch_size) : null;
    if (auto.checked && plan) pool.value = String(plan.workers);
    const workers = Number(pool.value);
    const current = client.settings();
    if (workers !== current.workers || batch_size !== current.batch_size) {
      client.configure({workers, batch_size});
    }
    describe();
  }

  function setWorkerSettings({workers, batch_size} = defaults) {
    pool.value = String(workers);
    size.value = String(batch_size);
    auto.checked = true;
    sync();
  }

  pool.onchange = () => {
    auto.checked = false;
    sync();
  };
  auto.onchange = size.onchange = sync;
  reset.onclick = () => {
    setWorkerSettings();
    options.dispatchEvent(new Event("change"));
  };
  restore.onclick = () => {
    auto.checked = true;
    auto.dispatchEvent(new Event("change", {bubbles: true}));
  };

  // These listeners run after the picker writes its fields, before form validation.
  byId("settings").addEventListener("input", sync);
  byId("apply-preset").addEventListener("click", () => { auto.checked = true; });
  client.subscribe(job => {
    locked = job.status === "running" || job.status === "queued";
    for (const field of [pool, size, reset, auto, restore]) field.disabled = locked;
  });
  ui.onChange(describe);
  setWorkerSettings();
  return setWorkerSettings;
}
