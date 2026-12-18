"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const createClient = require("../../../web/js/services/simulation-client.js");
const input = {reference:"exp(x)", from:-1, to:1, points:5, operators:1, tolerance:1e-6, batch_size:3};

test("manual job starts with both claims and snapshots never advance the clock", async () => {
  const client = createClient();
  const {job_id} = await client.createJob(input, {manual:true});
  const first = await client.getJob(job_id);
  assert.equal(first.tick, 1);
  assert.equal(first.paused, true);
  assert.deepEqual(await client.getJob(job_id), first);
  await assert.rejects(client.createJob(input), {message:"job_in_progress"});
  const stopped = client.actions.stopFirst();
  assert.equal(stopped.workers[0].online, false);
  assert.equal(client.actions.finish().tick, 10);
  assert.equal(client.actions.replay().replay.outcome, "duplicate");
  assert.equal(client.getAnalysis(job_id).entries[3].status, "match");
  await assert.rejects(client.getJob("missing"), {message:"job_not_found"});
});

test("automatic simulation completes without reads or a visible system tab", {timeout: 3000}, async () => {
  const client = createClient(1);
  const done = new Promise(resolve => client.subscribe(job => {
    if (job.status === "completed") resolve(job);
  }));
  const {job_id} = await client.createJob(input);
  const job = await done;
  assert.equal(job.simulated, true);
  assert.equal(job.completed_candidates, 6);
  assert.deepEqual(job, await client.getJob(job_id));
});

test("cancellation prevents old timers from advancing a new paused job", async () => {
  const client = createClient(4);
  const first = await client.createJob(input);
  assert.equal(client.actions.cancel().status, "cancelled");
  const second = await client.createJob(input, {manual:true});
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.notEqual(first.job_id, second.job_id);
  assert.equal(client.current().tick, 1);
  assert.equal(client.actions.toggle().paused, false);
  assert.equal(client.actions.toggle().paused, true);
  client.actions.cancel();
});

test("new pool settings do not mutate old jobs, and a live job locks configuration", async () => {
  const client = createClient();
  const first = await client.createJob(input, {manual:true});
  assert.throws(() => client.configure({workers:3,batch_size:2}), /job_in_progress/);
  client.actions.finish();
  client.configure({workers:3,batch_size:2});
  const second = await client.createJob({...input, batch_size:client.settings().batch_size}, {manual:true});
  assert.equal(client.current().workers[2].batch_id,"B-003");
  client.actions.cancel();
  const rows = client.listJobs();
  assert.deepEqual(rows.map(j => j.job_id), [second.job_id,first.job_id]);
  rows[1].events.length = 0;
  assert.equal((await client.getJob(first.job_id)).events.length,4);
  assert.equal((await client.getJob(first.job_id)).input.batch_size,3);
  assert.throws(() => client.configure({workers:11,batch_size:1}));
  assert.throws(() => client.configure({workers:1,batch_size:23}));
});
