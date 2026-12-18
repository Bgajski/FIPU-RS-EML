"use strict";

const simulationTable = typeof module === "undefined" ? csvTable : require("../services/csv.js");

// Each job has exactly one summary row. Simulation ticks are not elapsed time.
function simulationJobsCsv(jobs) {
  return simulationTable(
    "source,job_id,reference,workers,status,paused,completed_batches,total_batches,matches," +
    "completed_candidates,total_candidates,tick,from,to,points,operators,tolerance,batch_size",
    jobs.map(job => {
      const {reference, from, to, points, operators, tolerance, batch_size} = job.input;
      return ["simulation", job.job_id, reference, job.workers.length, job.status, Boolean(job.paused),
        job.completed_batches, job.total_batches, job.matches.length, job.completed_candidates,
        job.total_candidates, job.tick, from, to, points, operators, tolerance, batch_size];
    })
  );
}

// Sequence preserves the order of multiple events recorded during the same tick.
function simulationEventsCsv(job) {
  return simulationTable(
    "source,job_id,sequence,tick,event,worker_id,batch_id,attempt,expires,match_count,level,previous_batch_id,automatic",
    job.events.map((event, index) => [
      "simulation", job.job_id, index + 1, event.tick, event.type, event.worker_id,
      event.batch_id, event.attempt, event.expires, event.match_count, event.level,
      event.previous_batch_id, event.automatic
    ])
  );
}

if (typeof module !== "undefined") module.exports = {simulationJobsCsv, simulationEventsCsv};
