"use strict";

const traceText = typeof module === "undefined" ? ui : require("../i18n/language.js");

const architectureEvents = {
  claimed: "claimed", stopped: "stopped", restored: "workerRestored", expired: "expired",
  reassigned: "reassigned", completed: "finished", duplicate: "duplicateIgnored",
  cancelled: "cancelledEvent"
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
  const states = {
    queued: traceText.t("queuedBatch"), assigned: traceText.t("assigned"),
    completed: traceText.t("completed"), cancelled: traceText.t("cancelled")
  };
  const state = document.getElementById("arch-batch-state");
  state.dataset.state = waiting ? "waiting" : batch.status;
  state.textContent = (waiting ? traceText.t("awaitingExpiry") : states[batch.status]) +
    traceText.t("expressionLabel") + batch.size + traceText.t("attemptLabel") + batch.attempt;
  const body = document.getElementById("arch-path");
  body.replaceChildren();
  for (const event of events) {
    const row = body.insertRow();
    row.className = event.level;
    const worker = event.worker_id ? traceText.t("workerInitial") + event.worker_id.split("-")[1] : "—";
    for (const text of [event.tick, worker, event.attempt, traceText.t(architectureEvents[event.type])]) {
      row.insertCell().textContent = text ?? "—";
    }
  }
  if (!events.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 4;
    cell.textContent = traceText.t("unassigned");
  }
  const scroll = body.closest(".arch-scroll");
  scroll.scrollTop = scroll.scrollHeight;
}
function explainAssignment({batch, waiting, events}) {
  const id = batch.batch_id;
  if (waiting) {
    return id + traceText.t("stoppedHint", batch.expires);
  }
  if (batch.status === "cancelled") return id + traceText.t("jobCancelled");
  const expired = events.findLast(event => event.type === "expired");
  if (batch.status === "queued") {
    return id + (expired ? traceText.t("batchExpired") :
      traceText.t("batchReady"));
  }
  const owner = traceText.t("workerInitial") + batch.worker_id.split("-")[1];
  const action = batch.status === "completed" ? traceText.t("workerCompleted") : traceText.t("workerProcessing");
  if (!expired) return id + " · " + owner + action + traceText.t("nextAttempt") + batch.attempt + ".";
  const first = traceText.t("workerInitial") + expired.worker_id.split("-")[1];
  return id + traceText.t("reassignedHint", first, expired.tick, owner, action, batch.attempt);
}

if (typeof module !== "undefined") module.exports = {batchTrace, explainAssignment};
