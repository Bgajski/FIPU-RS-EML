"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {searchLimits, readCoordinatorLimits} = require("../../../web/js/search/limits.js");
const simulation = require("../../../web/js/services/simulation-client.js");
const local = require("../../../web/js/services/local-client.js");
const http = require("../../../web/js/services/http-client.js");
const {checkInput} = require("../../../web/js/search/input.js");
const engine = require("../../../web/js/search/local-engine.js");
const fixture = require("../../fixtures/search-cases.json")[0].input;

test("both clients use the frozen offline limits and cannot execute the planner", async () => {
  const client = simulation();
  const search = local(checkInput);
  assert.equal(search.limits, searchLimits.offline);
  assert.equal(client.limits, search.limits);
  assert.equal(Object.isFrozen(search.limits), true);
  assert.throws(() => engine.generate(searchLimits.planning.operators), /local_limit/);
  client.configure({workers: 10, batch_size: 22});
  assert.throws(() => client.configure({workers: 11, batch_size: 22}), /invalid_worker_count/);
  assert.throws(() => client.configure({workers: 10, batch_size: 23}), /invalid_batch_size/);
  await assert.rejects(search.createJob({...fixture, batch_size: 23}), /invalid_batch_size/);
});

test("explicit HTTP setup loads the advertised limits once without creating a job", async () => {
  const calls = [];
  const data = {operators: 6, points: 90, batch_size: 400};
  const client = await http.connect("/api", async (url, options) => {
    calls.push([url, options.method]);
    return {ok: true, json: async () => data};
  });
  assert.deepEqual(client.limits, data);
  assert.deepEqual(calls, [["/api/limits", "GET"]]);
  assert.equal(searchLimits.offline.operators, 2);
});

test("missing, fractional or invalid server limits fail closed", async () => {
  for (const bad of [null, {}, {...searchLimits.offline, operators: -1},
    {...searchLimits.offline, points: 1}, {...searchLimits.offline, batch_size: 1.5},
    {...searchLimits.offline, operators: "8"}]) {
    assert.throws(() => readCoordinatorLimits(bad), /invalid_limits/);
  }
  await assert.rejects(http.connect("/api", async () => ({ok: false, status: 503})), /http_503/);
});
