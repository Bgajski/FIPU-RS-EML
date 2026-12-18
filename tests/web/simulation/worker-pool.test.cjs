"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const createCoordinator = require("../../../web/js/simulation/coordinator.js");
const simulate = require("../../../web/js/simulation/run.js");
const createClient = require("../../../web/js/services/simulation-client.js");
const {architectureNodes} = require("../../../web/js/architecture/view.js");
const {architectureFrame} = require("../../../web/js/architecture/playback.js");
const {simulationJobsCsv, simulationEventsCsv} = require("../../../web/js/simulation/exports.js");

const input = {...require("../../fixtures/search-cases.json")[0].input, batch_size: 3};
const manyBatches = {...input, operators: 2, batch_size: 1};

for (const automatic of [false, true]) {
  const policy = automatic ? "automatic" : "manual";
  test(policy + " return keeps B-001 with worker 2 and preserves replay counts", () => {
    const run = simulate("S-001", input, 2);
    run.step();
    run.stopWorker("worker-1", automatic);
    for (let tick = 2; tick <= 5; tick++) {
      const job = run.step();
      assert.equal(job.workers[0].recovery.ready, false);
      assert.deepEqual(run.restoreWorker("worker-1"), job);
    }
    const assigned = run.step();
    assert.equal(assigned.tick, 6);
    assert.equal(assigned.workers[0].online, automatic);
    assert.equal(assigned.workers[1].batch_id, "B-001");
    if (!automatic) assert.equal(assigned.workers[0].recovery.ready, true);
    const restored = run.restoreWorker("worker-1");
    assert.equal(restored.workers[0].online, true);
    assert.equal(restored.workers[0].batch_id, null);
    assert.equal(restored.workers[1].batch_id, "B-001");
    assert.deepEqual(run.restoreWorker("worker-1"), restored);
    const job = run.finish();
    assert.equal(job.tick, 10);
    assert.equal(job.completed_batches, 2);
    assert.equal(job.matches.length, 1);
    assert.deepEqual(job.events.map(e => e.type),
      ["claimed", "claimed", "stopped", "expired", "completed", "reassigned", "restored", "completed"]);
    const event = job.events[6];
    assert.equal(event.automatic, automatic);
    assert.equal(event.previous_batch_id, "B-001");
    assert.equal(event.batch_id, null);
    assert.equal(event.tick, job.events[5].tick);
    const frames = job.events.map((_, i) => architectureFrame(job, i + 1));
    assert.deepEqual(frames.map(frame => architectureNodes(frame)[3].tone),
      ["active", "active", "offline", "offline", "offline", "offline", "idle", "idle"]);
    assert.equal(frames[6].workers[1].batch_id, "B-001");
    assert.equal(frames[6].completed_batches, 1);
    const replay = run.replay().replay;
    assert.equal(replay.outcome, "duplicate");
    assert.deepEqual(replay.before, replay.after);
  });
}

test("worker 10 may pull new work only after another worker has taken B-010", async () => {
  const client = createClient();
  let changes = 0;
  const unsubscribe = client.onSettingsChange(() => changes++);
  client.configure({workers: 10, batch_size: 1});
  await client.createJob(manyBatches, {manual: true});
  assert.equal(client.current().workers[9].batch_id, "B-010");
  const failed = client.actions.stopWorker("worker-10", true);
  assert.equal(failed.workers[9].online, false);
  const done = client.actions.finish();
  assert.equal(done.completed_batches, 22);
  assert.equal(done.completed_candidates, 22);
  const index = done.events.findIndex(e => e.type === "restored");
  assert.ok(index > 0);
  assert.ok(done.events.slice(0, index).some(e =>
    e.type === "reassigned" && e.batch_id === "B-010" && e.worker_id !== "worker-10"));
  assert.ok(done.events.slice(index + 1).some(e =>
    e.type === "claimed" && e.worker_id === "worker-10" && e.batch_id !== "B-010"));
  assert.deepEqual(done.matches, simulate("control", manyBatches, 1).finish().matches);
  unsubscribe();
  client.configure({workers: 1, batch_size: 1});
  assert.equal(changes, 1);
  assert.equal(client.listJobs()[0].workers.length, 10);
});

test("idle, unknown and last online workers cannot be stopped, cancellation prevents a return", () => {
  const run = simulate("S-002", input, 5);
  const start = run.step();
  assert.deepEqual(run.stopWorker("worker-3"), start);
  assert.deepEqual(run.stopWorker("unknown"), start);
  const loss = run.stopWorker("worker-2", true);
  assert.equal(loss.workers[1].online, false);
  const cancelled = run.cancel();
  assert.deepEqual(run.restoreWorker("worker-2"), cancelled);
  assert.deepEqual(run.step(), cancelled);
  const two = simulate("S-003", input, 2);
  two.step();
  const first = two.stopWorker("worker-1");
  assert.deepEqual(two.stopWorker("worker-2"), first);
  assert.equal(two.finish().completed_batches, 2);
});

test("restoring a worker never revives its expired lease", () => {
  const c = createCoordinator("S-004", input, ["A", "B"]);
  c.nextTick();
  const old = c.pull("A");
  assert.ok(c.stop(old));
  c.nextTick();
  c.nextTick();
  assert.equal(c.restore("A"), false);
  const current = c.pull("B");
  assert.equal(current.batch_id, old.batch_id);
  assert.equal(current.attempt, 2);
  assert.ok(c.restore("A"));
  assert.equal(c.heartbeat(old), false);
  assert.equal(c.submit({...old, results: []}), "stale");
  assert.equal(c.heartbeat(current), true);
  assert.equal(c.pull("A").batch_id, "B-002");
});

test("CSV summaries and event logs keep sequence, source, recovery policy and numeric fields", () => {
  const run = simulate("S-005", input, 2);
  run.step();
  run.stopWorker("worker-1", true);
  const done = run.finish();
  const events = simulationEventsCsv(done).trimEnd().split("\r\n");
  assert.equal(events.length, done.events.length + 1);
  assert.match(events[6], /^"simulation","S-005",6,6,"reassigned","worker-2","B-001",2,/);
  assert.match(events[7], /^"simulation","S-005",7,6,"restored","worker-1","".*"B-001","true"$/);
  const jobs = simulationJobsCsv([done, {...done, job_id: '=bad("A,B")'}]).trimEnd().split("\r\n");
  assert.equal(jobs.length, 3);
  assert.ok(!jobs[0].includes("elapsed_ms"));
  assert.match(jobs[1], /^"simulation","S-005","exp\(x\)",2,"completed","false",2,2,1,6,6,10,-1,1,5,1,0.000001,3$/);
  assert.ok(jobs[2].includes("\"'=bad(\"\"A,B\"\")\""));
});
