"use strict";

// Compare the local client with the offline lab fixtures and exercise the HTTP adapter.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {checkInput, parseDecimal} = require("../../../web/js/search/input.js");
const createLocalClient = require("../../../web/js/services/local-client.js");
const createHttpClient = require("../../../web/js/services/http-client.js");
const searchCases = require("../../fixtures/search-cases.json");
const workerCases = require("../../fixtures/worker-cases.json");

test("lab data and both JSON fixtures agree", () => {
  const html = fs.readFileSync(path.join(__dirname, "../../manual/search/lab.html"), "utf8");
  const block = html.split('<script type="application/json" id="case-data">')[1].split("</script>")[0];
  assert.deepEqual(JSON.parse(block), {searchCases, workerCases});
});

for (const example of searchCases) {
  test(example.id, {timeout: 3000}, async () => {
    const client = createLocalClient(checkInput);
    const input = {...example.input, batch_size: example.execution.batch_size};
    const expected = example.expected;
    if (expected.outcome === "invalid_settings") {
      await assert.rejects(client.createJob(input), {message: expected.reason});
      return;
    }
    const {samples} = checkInput(input, client.limits);
    if (expected.sample_x) assert.deepEqual(samples.map(p => p.x), expected.sample_x);
    if (expected.sample_y) {
      samples.forEach((p, i) => assert.ok(Math.abs(p.y - expected.sample_y[i]) <= 1e-14));
    }
    const {job_id} = await client.createJob(input);
    let status = await client.getJob(job_id);
    while (["queued", "running"].includes(status.status)) {
      const previous = status.completed_candidates;
      await new Promise(resolve => setTimeout(resolve, 2));
      status = await client.getJob(job_id);
      assert.ok(status.completed_candidates >= previous);
    }
    assert.equal(status.status, "completed");
    assert.equal(status.total_candidates, expected.candidates);
    assert.equal(status.completed_candidates, expected.candidates);
    assert.equal(status.total_batches, expected.completed_batches);
    assert.equal(status.completed_batches, expected.completed_batches);
    assert.deepEqual(status.matches, expected.matches);
    assert.deepEqual(await client.getJob(job_id), status);
  });
}

test("Croatian and scientific inputs stay numeric", () => {
  assert.equal(parseDecimal("−0,5"), -0.5);
  assert.equal(parseDecimal("1e-6"), 0.000001);
  assert.ok(Number.isNaN(parseDecimal("0,2.1")));
  assert.ok(Number.isNaN(parseDecimal("1 + 1")));
});

test("unknown strings and excessive local limits are rejected", async () => {
  const client = createLocalClient(checkInput);
  const input = {...searchCases[0].input, batch_size: 3};
  for (const invalid of [{reference:"alert(1)"}, {operators:3}, {points:102},
                         {points:1}, {tolerance:0}, {tolerance:Infinity}, {batch_size:0}]) {
    await assert.rejects(client.createJob({...input, ...invalid}));
  }
});

test("proposed HTTP endpoints, encoded job ID and request body", async () => {
  const input = {...searchCases[0].input, batch_size: 3};
  const calls = [];
  const job = {job_id:"id 1", status:"completed", completed_candidates:6, total_candidates:6,
               total_batches:2, completed_batches:2, matches:searchCases[0].expected.matches};
  const send = async (url, options) => {
    calls.push({url, method: options.method, body: options.body});
    return {ok: true, json: async () => options.method === "POST" ? {job_id:"id 1"} : job};
  };
  const client = createHttpClient("/api", {operators:2, points:101}, send);
  const {job_id} = await client.createJob(input);
  assert.deepEqual(await client.getJob(job_id), job);
  assert.deepEqual(calls, [
    {url:"/api/jobs", method:"POST", body:JSON.stringify(input)},
    {url:"/api/jobs/id%201", method:"GET", body:undefined}
  ]);
});

test("a lost response never duplicates a POST and caps GET attempts at three", async () => {
  let calls = 0;
  const send = async () => { calls++; throw new TypeError("disconnected"); };
  const client = createHttpClient("/api", {}, send);
  await assert.rejects(client.createJob({}));
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(client.getJob("id"));
  assert.equal(calls, 3);
});
