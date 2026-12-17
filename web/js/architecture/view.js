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
    const progress = worker.inspected + " / " + worker.size;
    return {
      name: "Radnik " + (i + 1),
      tone: !worker.online ? "offline" : busy ? "active" : "idle",
      batch: busy || "",
      detail: !worker.online ? "Zaustavljen" : busy ? "Provjereno " + progress : "Slobodan"
    };
  });
  return [
    {name: "Preglednik", detail: job.job_id},
    {name: "Koordinator", detail: job.paused ? "Pauzirano" : states[job.status]},
    {name: "Memorija", detail: "Paketi " + job.completed_batches + " / " + job.total_batches},
    ...workers
  ];
}

function mountArchitecture(client) {
  const byId = id => document.getElementById("arch-" + id);
  function drawPlan() {
    drawArchitectureMap(architecturePlan(client.settings().workers));
  }

  function draw(job) {
    byId("mode").textContent = "Simulacija u pregledniku";
    byId("summary").textContent = job.job_id + " · " + job.input.reference + " · Korak " + job.tick +
      " · Potvrđeni kandidati " + job.completed_candidates + " / " + job.total_candidates +
      " · Nalazi " + job.matches.length;
    byId("legend").textContent = "Plava crta vodi do radnika s aktivnim paketom. Potvrde su u memoriji preglednika.";
    drawArchitectureMap(architectureNodes(job));
  }

  byId("summary").setAttribute("role", "status");
  document.getElementById("sim-options").addEventListener("change", () => {
    if (!client.current()) drawPlan();
  });
  client.subscribe(draw);
  drawPlan();
}
if (typeof module !== "undefined") module.exports = {architecturePlan, architectureNodes};
