"use strict";

// The two screens operate on one live job, with a shared worker and return policy.
function mountWorkerControls(client) {
  let job;
  let target = "worker-1";
  let automatic = false;

  function mount(prefix, anchor) {
    const stop = document.getElementById(prefix + "-stop");
    const bar = document.createElement("div");
    bar.className = "sim-buttons worker-controls";
    bar.hidden = true;
    bar.innerHTML = `
      <label><span data-i18n="failureTarget">Simuliraj ispad</span> <select></select></label>
      <label><input type="checkbox"> <span data-i18n="autoReturn">Automatski povratak</span></label>
      <button type="button" class="secondary" data-i18n="restoreWorker">Vrati radnika</button>
      <span class="return-hint" role="status"></span>`;
    document.querySelector(anchor).after(bar);
    const select = bar.querySelector("select");
    const checkbox = bar.querySelector("input");
    const restore = bar.querySelector("button");
    const hint = bar.querySelector(".return-hint");
    select.id = prefix + "-target";
    checkbox.id = prefix + "-auto-return";
    restore.id = prefix + "-restore";
    hint.id = prefix + "-return-hint";
    restore.before(stop);
    // The standalone button has a fixed label. The live controls use the selected ID.
    stop.removeAttribute("data-i18n");
    stop.replaceChildren();
    ui.mount(bar);

    select.onchange = () => {
      target = select.value;
      draw();
    };
    checkbox.onchange = () => {
      automatic = checkbox.checked;
      draw();
    };
    stop.onclick = () => {
      const worker = job.workers.find(w => w.worker_id === target);
      if (!worker?.batch_id) return;
      document.getElementById("arch-batch").value = worker.batch_id;
      client.actions.stopWorker(target, automatic);
    };
    restore.onclick = () => client.actions.restoreWorker(target);
    return {bar, select, checkbox, stop, restore, hint};
  }

  const controls = [mount("sim", "#system-panel .sim-buttons"), mount("arch", ".arch-toolbar")];

  function draw() {
    if (!job) return;
    const index = job.workers.findIndex(w => w.worker_id === target);
    const worker = job.workers[index];
    const loss = worker.recovery;
    const hasBackup = job.workers.some(w => w.online && w.worker_id !== target);
    let hint = "";
    if (loss) {
      hint = loss.ready ? ui.t("canReturn", loss.batch_id) : ui.t("awaitReturn", loss.batch_id);
    } else if (!hasBackup) {
      hint = ui.t("lastWorker");
    } else if (!worker.batch_id) {
      hint = ui.t("needsBatch");
    } else {
      hint = ui.t(automatic ? "autoHint" : "manualHint", worker.batch_id);
    }

    for (const {bar, select, checkbox, stop, restore, hint: message} of controls) {
      bar.hidden = job.status !== "running";
      if (bar.hidden) continue;
      if (select.length !== job.workers.length) {
        select.replaceChildren();
        for (const w of job.workers) select.add(new Option("", w.worker_id));
      }
      job.workers.forEach((w, i) => {
        select.options[i].text = ui.t("workerLabel") + (i + 1) + (w.online ? "" : " · " + ui.t("offline"));
      });
      select.value = target;
      checkbox.checked = loss?.automatic ?? automatic;
      checkbox.disabled = Boolean(loss);
      stop.hidden = !worker.online;
      stop.disabled = !hasBackup || !worker.batch_id;
      stop.textContent = ui.t("stopSelected", index + 1);
      restore.hidden = worker.online || loss?.automatic;
      restore.disabled = !loss?.ready;
      if (message.textContent !== hint) message.textContent = hint;
    }
  }

  client.subscribe(snapshot => {
    if (snapshot.job_id !== job?.job_id) target = snapshot.workers[0].worker_id;
    job = snapshot;
    draw();
  });
  ui.onChange(draw);
}
