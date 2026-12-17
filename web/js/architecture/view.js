"use strict";

function architecturePlan(count) {
  const workers = Array.from({length: count}, (_, i) => ({
    name: "Radnik " + (i + 1), detail: "Provjera izraza"
  }));
  return [
    {name: "Preglednik", detail: "Web sučelje"},
    {name: "Koordinator", detail: "FastAPI"},
    {name: "SQLite", detail: "Planirana pohrana"},
    ...workers
  ];
}

function mountArchitecture(client) {
  function drawPlan() {
    drawArchitectureMap(architecturePlan(client.settings().workers));
  }
  document.getElementById("sim-options").addEventListener("change", drawPlan);
  drawPlan();
}
if (typeof module !== "undefined") module.exports = {architecturePlan};
