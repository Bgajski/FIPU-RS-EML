"use strict";

const jobStatusNames = {
  queued: "queued", running: "running", completed: "completed",
  cancelled: "cancelled", failed: "failed"
};

// Check a polled response before it can replace the current progress or results.
function validateJobSnapshot(job, id, tolerance) {
  if (job.job_id !== id || !Object.hasOwn(jobStatusNames, job.status)) throw new Error("invalid_job");
  const counts = [job.total_candidates, job.completed_candidates, job.total_batches, job.completed_batches];
  if (!counts.every(n => Number.isSafeInteger(n) && n >= 0) ||
      job.completed_candidates > job.total_candidates || job.completed_batches > job.total_batches) {
    throw new Error("invalid_progress");
  }
  if (job.status === "completed") {
    const finished = job.completed_candidates === job.total_candidates &&
      job.completed_batches === job.total_batches;
    const valid = Array.isArray(job.matches) && job.matches.every(match =>
      typeof match.expression === "string" && match.expression.length > 0 &&
      Number.isFinite(match.max_abs_error) && match.max_abs_error >= 0 &&
      match.max_abs_error < tolerance
    );
    if (!finished || !valid) throw new Error("invalid_result");
  }
}

if (typeof module !== "undefined") module.exports = validateJobSnapshot;
