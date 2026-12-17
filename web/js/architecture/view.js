"use strict";

function architecturePlan(count) {
  const workers = Array.from({length: count}, (_, i) => ({
    name: "Radnik " + (i + 1), detail: "Provjera izraza"
  }));
  return [
    {name: "Preglednik", detail: "Web sučelje", planned: true},
    {name: "Koordinator", detail: "FastAPI"},
    {name: "SQLite", detail: "Planirana pohrana"},
    ...workers
  ];
}

function architectureNodes(job) {
  const states = {queued: "Na čekanju", running: "U tijeku", completed: "Dovršeno", cancelled: "Otkazano"};
  const workers = job.workers.map((worker, i) => {
    const busy = worker.online && worker.batch_id;
    const progress = job.historical ? "Pokušaj " + worker.attempt :
      "Provjereno " + worker.inspected + " / " + worker.size;
    return {
      name: "Radnik " + (i + 1),
      tone: !worker.online ? "offline" : busy ? "active" : "idle",
      batch: busy || "",
      detail: !worker.online ? "Zaustavljen" : busy ? progress : "Slobodan"
    };
  });
  const last = job.events.at(-1);
  const receipt = last?.type === "duplicate" ? "duplicate" :
    last?.type === "completed" && last.tick === job.tick ? "accepted" : "idle";
  return [
    {name: "Preglednik", detail: job.job_id},
    {name: "Koordinator", detail: job.paused ? "Pauzirano" : states[job.status]},
    {name: "Memorija", tone: receipt, detail: "Paketi " + job.completed_batches + " / " + job.total_batches},
    ...workers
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
  byId("stop").onclick = () => {
    picker.value = latest.workers[0].batch_id;
    client.actions.stopFirst();
  };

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
    byId("toggle").textContent = job.paused ? "Nastavi automatski" : "Pauziraj";
    byId("stop").disabled = job.workers.length < 2 || !job.workers[0].batch_id;
    if (job.replay) picker.value = job.replay.batch_id;
    latest = job;
    display(job);
  }

  function display(job) {
    visible = job;
    drawStorage(job);
    byId("mode").textContent = job.historical ? "Simulacija · pregled dnevnika" : "Simulacija u pregledniku";
    byId("summary").textContent = job.job_id + " · " + job.input.reference + " · Korak " + job.tick +
      " · Potvrđeni kandidati " + job.completed_candidates + " / " + job.total_candidates +
      " · Nalazi " + (job.historical ? job.match_count : job.matches.length);
    byId("legend").textContent = "Plava crta vodi do radnika s aktivnim paketom. Potvrde su u memoriji preglednika.";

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
  document.getElementById("sim-options").addEventListener("change", () => {
    if (!client.current()) drawPlan();
  });
  client.subscribe(draw);
  drawPlan();
}
if (typeof module !== "undefined") module.exports = {architecturePlan, architectureNodes};
