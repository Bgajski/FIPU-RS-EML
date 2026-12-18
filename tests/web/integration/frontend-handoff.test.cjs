"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const simulate = require("../../../web/js/services/simulation-client.js");
const assess = require("../../../web/js/planning/search-plan.js");
const choose = require("../../../web/js/simulation/batch-plan.js");
const summarize = require("../../../web/js/performance/benchmarks.js");
const ui = require("../../../web/js/i18n/language.js");
const input = {...require("../../fixtures/search-cases.json")[0].input, batch_size: 3};

test("planning a large workload cannot change a paused simulation or its settings", async () => {
  const client = simulate();
  await client.createJob(input, {manual: true});
  const before = client.current();
  const options = client.settings();
  const record = assess({operators: 10, points: 101, batch_size: 127, workers: 3});
  assert.equal(record.level, "over");
  choose(2);
  assert.throws(() => client.configure({workers: 8, batch_size: 3}), /job_in_progress/);
  assert.deepEqual(client.settings(), options);
  assert.deepEqual(client.current(), before);
  assert.equal(client.listJobs().length, 1);
  client.actions.cancel();
});

test("resubmitting the matched batch after recovery leaves both counters unchanged", async () => {
  const client = simulate();
  client.configure({workers: 2, batch_size: 3});
  await client.createJob(input, {manual: true});
  client.actions.stopFirst();
  const completed = client.actions.finish();
  assert.equal(completed.status, "completed");
  const history = completed.events.filter(e => e.batch_id === "B-001");
  assert.deepEqual(history.filter(e => ["claimed","reassigned"].includes(e.type))
    .map(e => e.worker_id), ["worker-1","worker-2"]);
  assert.ok(history.some(e => e.type === "expired"));
  const {replay} = client.actions.replay();
  assert.equal(replay.batch_id, "B-002");
  assert.deepEqual(replay.before, {matches: 1, completed_batches: 2});
  assert.deepEqual(replay.after, replay.before);
  assert.throws(() => summarize(Array(9).fill(completed)));
});

test("the message and the decision survive a language change", () => {
  const params = {operators: 8, points: 101, batch_size: 500, workers: 3};
  const row = assess(params);
  try {
    for (const language of ["en", "hr"]) {
      ui.change(language);
      const note = ui.t("planLarge",7,8,row.exact,ui.decimal(6.63));
      assert.ok(note.includes(language === "hr" ? "6,63" : "6.63"));
      assert.deepEqual(assess(params), row);
    }
  } finally { ui.change("hr"); }
});
