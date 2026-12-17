"use strict";

const architectureEvents = {
  claimed: "Preuzimanje", stopped: "Ispad radnika", expired: "Istek dodjele",
  reassigned: "Nova dodjela", completed: "Dovršetak", duplicate: "Duplikat zanemaren",
  cancelled: "Otkazivanje"
};

function batchTrace(job, id) {
  const batch = job.batches.find(item => item.batch_id === id);
  if (!batch) throw new RangeError("unknown_batch");
  const owner = job.workers.find(worker => worker.worker_id === batch.worker_id);
  const waiting = batch.status === "assigned" && owner?.online === false;
  const events = job.events.filter(event => event.batch_id === id ||
    (batch.status === "cancelled" && event.type === "cancelled"));
  return {batch, waiting, events};
}

function drawBatchTrace({batch, waiting, events}) {
  const states = {queued: "U redu čekanja", assigned: "U obradi", completed: "Dovršeno", cancelled: "Otkazano"};
  const state = document.getElementById("arch-batch-state");
  state.dataset.state = waiting ? "waiting" : batch.status;
  state.textContent = (waiting ? "Čeka istek dodjele" : states[batch.status]) +
    " · Izrazi " + batch.size + " · Pokušaji " + batch.attempt;
  const body = document.getElementById("arch-path");
  body.replaceChildren();
  for (const event of events) {
    const row = body.insertRow();
    row.className = event.level;
    const worker = event.worker_id ? "R" + event.worker_id.split("-")[1] : "—";
    for (const text of [event.tick, worker, event.attempt, architectureEvents[event.type]]) {
      row.insertCell().textContent = text ?? "—";
    }
  }
  if (!events.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 4;
    cell.textContent = "Paket još nije dodijeljen.";
  }
  const scroll = body.closest(".arch-scroll");
  scroll.scrollTop = scroll.scrollHeight;
}
if (typeof module !== "undefined") module.exports = {batchTrace};
