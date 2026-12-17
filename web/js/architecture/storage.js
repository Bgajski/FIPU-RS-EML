"use strict";

// Playback is read-only. Only the live, completed job may repeat a submission.
function storageSummary(job) {
  if (job.historical || job.status !== "completed") return null;
  if (!job.matches.length) return {available: false};
  if (!job.replay) return {available: true};
  const {before, after, batch_id, outcome} = job.replay;
  const rows = [
    ["Nalazi", before.matches, after.matches],
    ["Dovršeni paketi", before.completed_batches, after.completed_batches]
  ];
  const unchanged = outcome === "duplicate" && rows.every(([, a, b]) => a === b);
  return {available: true, batch_id, unchanged, rows};
}

function drawStorage(job) {
  const result = storageSummary(job);
  const panel = document.getElementById("arch-storage");
  const body = document.getElementById("arch-difference");
  document.getElementById("arch-repeat").hidden = !result?.available;
  document.getElementById("arch-no-match").hidden = result?.available !== false;
  body.replaceChildren();
  panel.hidden = !result?.rows;
  if (panel.hidden) return;
  panel.dataset.unchanged = String(result.unchanged);
  const text = result.unchanged ? "Koordinator je prepoznao duplikat. Oba su brojača ostala ista." :
    "Provjeri ishod predaje i oba brojača.";
  document.getElementById("arch-outcome").textContent = result.batch_id + " · " + text;
  for (const [label, before, after] of result.rows) {
    const row = body.insertRow();
    for (const value of [label, before, after, after - before]) row.insertCell().textContent = value;
  }
}
if (typeof module !== "undefined") module.exports = {storageSummary};
