"use strict";

// Rebuild only what the selected prefix proves. A tick may contain several events.
function architectureFrame(job, count) {
  if (!Number.isInteger(count) || count < 1 || count > job.events.length) {
    throw new RangeError("event_count");
  }
  const events = job.events.slice(0, count);
  const workers = job.workers.map(w => ({worker_id: w.worker_id, online: true, batch_id: null}));
  const batches = job.batches.map(b => ({
    batch_id: b.batch_id, size: b.size, worker_id: null, attempt: 0, status: "queued"
  }));
  let matchCount = 0;
  let cancelled = false;

  for (const event of events) {
    const worker = workers.find(w => w.worker_id === event.worker_id);
    const batch = batches.find(b => b.batch_id === event.batch_id);
    switch (event.type) {
      case "claimed":
      case "reassigned":
        worker.batch_id = event.batch_id;
        worker.attempt = event.attempt;
        batch.worker_id = event.worker_id;
        batch.attempt = event.attempt;
        batch.status = "assigned";
        break;
      case "stopped":
        worker.online = false;
        worker.batch_id = null;
        batch.expires = event.expires;
        break;
      case "restored":
        worker.online = true;
        worker.batch_id = null;
        break;
      case "expired":
        worker.batch_id = null;
        batch.worker_id = null;
        batch.status = "queued";
        break;
      case "completed":
        worker.batch_id = null;
        batch.status = "completed";
        matchCount += event.match_count;
        break;
      case "cancelled":
        cancelled = true;
        for (const w of workers) w.batch_id = null;
        for (const b of batches) {
          if (b.status !== "completed") {
            b.worker_id = null;
            b.status = "cancelled";
          }
        }
        break;
      case "duplicate":
        // A replay of an existing receipt cannot add another match.
        break;
    }
  }

  const done = batches.filter(b => b.status === "completed");
  return {
    historical: true, job_id: job.job_id, input: job.input, tick: events.at(-1).tick,
    status: cancelled ? "cancelled" : done.length === batches.length ? "completed" : "running",
    batches, workers, events, match_count: matchCount,
    completed_batches: done.length, total_batches: batches.length, total_candidates: job.total_candidates,
    completed_candidates: done.reduce((sum, b) => sum + b.size, 0)
  };
}

function mountPlayback(show) {
  const byId = id => document.getElementById("arch-" + id);
  const select = byId("event");
  const slider = byId("position");
  const play = byId("play");
  let job;
  let index = 0;
  let timer = null;

  function pause() {
    clearInterval(timer);
    timer = null;
    play.textContent = ui.t("play");
  }

  function updateControls() {
    const last = index === job.events.length - 1;
    select.selectedIndex = index;
    slider.value = index + 1;
    slider.setAttribute("aria-valuetext", select.options[index].text);
    byId("prev").disabled = index === 0;
    byId("next").disabled = byId("end").disabled = last;
    if (last) pause();
  }

  function seek(next) {
    if (next < 0 || next >= job.events.length) return;
    index = next;
    updateControls();
    const frame = index === job.events.length - 1 ? job : architectureFrame(job, index + 1);
    show(frame, job.events[index].batch_id ?? job.events[index].previous_batch_id);
  }

  function eventTitle(event, i) {
    const worker = event.worker_id ? ui.t("workerInitial") + event.worker_id.split("-")[1] : "";
    return [(i + 1) + "/" + job.events.length, ui.t("lowerStep") + event.tick,
      event.batch_id, worker, ui.t(architectureEvents[event.type])].filter(Boolean).join(" · ");
  }

  ui.onChange(() => {
    play.textContent = timer === null ? ui.t("play") : ui.t("pausePlayback");
    if (!job || byId("playback").hidden) return;
    job.events.forEach((event, i) => {
      select.options[i].textContent = eventTitle(event, i);
    });
    slider.setAttribute("aria-valuetext", select.options[index].text);
  });

  function load(snapshot) {
    pause();
    job = snapshot;
    const ready = job.status === "completed" || job.status === "cancelled";
    byId("playback").hidden = !ready;
    if (!ready) return;
    select.replaceChildren();
    job.events.forEach((event, i) => {
      select.add(new Option(eventTitle(event, i), String(i)));
    });
    slider.max = job.events.length;
    index = job.events.length - 1;
    play.disabled = job.events.length < 2;
    updateControls();
  }

  function jump(next) {
    pause();
    seek(next);
  }
  byId("prev").onclick = () => jump(index - 1);
  byId("next").onclick = () => jump(index + 1);
  byId("end").onclick = () => jump(job.events.length - 1);
  select.onchange = () => jump(select.selectedIndex);
  slider.oninput = () => jump(Number(slider.value) - 1);
  play.onclick = () => {
    if (timer !== null) return pause();
    if (index === job.events.length - 1) seek(0);
    play.textContent = ui.t("pausePlayback");
    timer = setInterval(() => seek(index + 1), 1000);
  };
  window.addEventListener("hashchange", () => {
    if (location.hash !== "#architecture") pause();
  });
  return {load, pause};
}
if (typeof module !== "undefined") module.exports = {architectureFrame};
