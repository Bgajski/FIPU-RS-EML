"use strict";

const viewText = typeof module === "undefined" ? ui : require("../i18n/language.js");

const workerCapacity = (typeof module === "undefined" ? createSimulation : require("../simulation/run.js")).capacity;

// Inactive positions exist only in the view. They never enter a job or its counters.
function workerSlots(workers) {
  return Array.from({length: workerCapacity}, (_, i) => ({
    name: viewText.t("workerLabel") + (i + 1), batch: "",
    ...(workers[i] || {tone: "unused", detail: viewText.t("notIncluded")})
  }));
}

function architecturePlan(count) {
  const workers = Array.from({length: count}, () => ({
    tone: "ready", detail: viewText.t("plannedWorker")
  }));
  return [
    {name: viewText.t("browser"), detail: viewText.t("webUi"), planned: true},
    {name: viewText.t("coordinator"), detail: "FastAPI"},
    {name: "SQLite", detail: viewText.t("plannedStorage")},
    ...workerSlots(workers)
  ];
}

function architectureNodes(job) {
  const states = {
    queued: viewText.t("queued"), running: viewText.t("running"),
    completed: viewText.t("completed"), cancelled: viewText.t("cancelled")
  };
  const workers = job.workers.map(worker => {
    const busy = worker.online && worker.batch_id;
    const progress = job.historical ? viewText.t("attemptNumber") + worker.attempt :
      viewText.t("checkedLabel") + worker.inspected + " / " + worker.size;
    return {
      tone: !worker.online ? "offline" : busy ? "active" : "idle",
      batch: busy || "",
      detail: !worker.online ? viewText.t("offline") : busy ? progress : viewText.t("idle")
    };
  });
  const last = job.events.at(-1);
  const receipt = last?.type === "duplicate" ? "duplicate" :
    last?.type === "completed" && last.tick === job.tick ? "accepted" : "idle";
  return [
    {name: viewText.t("browser"), detail: job.job_id},
    {name: viewText.t("coordinator"), detail: job.paused ? viewText.t("paused") : states[job.status]},
    {name: viewText.t("memory"), tone: receipt, detail: viewText.t("batchCountLabel") + job.completed_batches + " / " + job.total_batches},
    ...workerSlots(workers)
  ];
}

function mountArchitecture(client) {
  const byId = id => document.getElementById("arch-" + id);
  const picker = byId("batch");
  let latest;
  let visible;
  const playback = mountPlayback((frame, batchId) => {
    if (batchId) picker.value = batchId;
    display(frame);
  });
  // The two views share the same actions. Only the client advances the simulation.
  byId("repeat").onclick = client.actions.replay;
  byId("step").onclick = client.actions.step;
  byId("toggle").onclick = client.actions.toggle;
  byId("finish").onclick = client.actions.finish;
  byId("cancel").onclick = client.actions.cancel;

  function drawPlan() {
    drawArchitectureMap(architecturePlan(client.settings().workers));
  }

  function draw(job) {
    playback.load(job);
    byId("roles").hidden = true;
    byId("track").hidden = false;
    if (job.job_id !== latest?.job_id) {
      picker.replaceChildren();
      for (const batch of job.batches) picker.add(new Option(batch.batch_id, batch.batch_id));
    }
    byId("controls").hidden = job.status !== "running";
    byId("toggle").textContent = job.paused ? viewText.t("resume") : viewText.t("pause");
    if (job.replay) picker.value = job.replay.batch_id;
    latest = job;
    display(job);
  }

  function display(job) {
    visible = job;
    drawStorage(job);
    byId("mode").textContent = job.historical ? viewText.t("logReview") : viewText.t("browserSimulation");
    byId("summary").textContent = job.job_id + " · " + job.input.reference + viewText.t("stepLabel") + job.tick +
      viewText.t("confirmedLabel") + job.completed_candidates + " / " + job.total_candidates +
      viewText.t("matchLabel") + (job.historical ? job.match_count : job.matches.length);
    byId("legend").textContent = viewText.t("liveLegend");

    drawTrace(job);
  }

  function drawTrace(job) {
    const trace = batchTrace(job, picker.value);
    const nodes = architectureNodes(job);
    for (const worker of nodes.slice(3)) {
      if (worker.batch === picker.value) worker.tone = "active selected";
    }
    drawArchitectureMap(nodes);
    drawBatchTrace(trace);
    byId("explain").hidden = false;
    byId("explain").dataset.state = trace.waiting ? "waiting" : trace.batch.status;
    byId("explain").textContent = explainAssignment(trace);
  }

  picker.addEventListener("change", () => {
    playback.pause();
    drawTrace(visible);
  });
  byId("summary").setAttribute("role", "status");
  client.onSettingsChange(() => {
    if (!client.current()) drawPlan();
  });
  viewText.onChange(() => {
    if (!visible) return drawPlan();
    byId("toggle").textContent = latest.paused ? viewText.t("resume") : viewText.t("pause");
    // The operator may be reviewing an earlier event.
    const log = byId("path").closest(".arch-scroll");
    const scrollTop = log.scrollTop;
    display(visible);
    log.scrollTop = scrollTop;
  });
  client.subscribe(draw);
  drawPlan();
}
if (typeof module !== "undefined") module.exports = {architecturePlan, architectureNodes};
