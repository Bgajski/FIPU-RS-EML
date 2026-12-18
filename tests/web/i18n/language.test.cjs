"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ui = require("../../../web/js/i18n/language.js");
const messages = require("../../../web/js/i18n/messages.js");
const {parseDecimal} = require("../../../web/js/search/input.js");
const {rows, formatSpeedup} = require("../../../web/js/performance/benchmarks.js");
const benchmarkCsv = require("../../../web/js/performance/csv.js");
const simulate = require("../../../web/js/simulation/run.js");
const {batchTrace, explainAssignment} = require("../../../web/js/architecture/trace.js");
const cases = require("../../fixtures/search-cases.json");

test.afterEach(() => ui.change("hr"));

test("the interface defaults to Croatian and accepts only Croatian or English", () => {
  assert.equal(ui.locale, "hr-HR");
  assert.equal(ui.t("title"), "Pretraga EML izraza");
  ui.change("en");
  assert.equal(ui.locale, "en-US");
  assert.equal(ui.t("numericalMatch"), "Numerical match on sampled points");
  assert.match(ui.t("disclaimer"), /does not prove/);
  ui.change("unsupported");
  assert.equal(ui.locale, "en-US");
  ui.change("hr");
  assert.equal(ui.t("numericalMatch"), "Numeričko podudaranje na uzorkovanim točkama");
});

test("each translation pair uses the same numbered placeholders", () => {
  const tokens = value => (value.match(/\{\d+\}/g) || []).sort();
  for (const [key, pair] of Object.entries(messages)) {
    assert.equal(pair.length, 2, key);
    assert.ok(pair.every(text => typeof text === "string" && text.trim().length), key);
    assert.deepEqual(tokens(pair[0]), tokens(pair[1]), key);
  }
  assert.equal(ui.t("simulationSettings", 2, 3), "Radnici 2 · Veličina paketa 3");
  ui.change("en");
  assert.equal(ui.t("simulationSettings", 2, 3), "Workers 2 · Batch size 3");
  assert.throws(() => ui.t("missing"), /Missing UI message/);
});

test("the page, templates and literal translation calls use known keys", () => {
  const web = path.join(__dirname, "../../../web");
  const js = path.join(web, "js");
  const files = fs.readdirSync(js, {recursive: true})
    .filter(name => name.endsWith(".js") && !name.startsWith("i18n"))
    .map(name => path.join(js, name));
  files.push(path.join(web, "index.html"));
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    const keys = source.matchAll(/(?:data-i18n(?:-[a-z-]+)?=|\.t\()"([^"]+)"(?!\s*\+)/g);
    for (const [, key] of keys) assert.ok(Object.hasOwn(messages, key), file + " " + key);
  }
});

test("all guided examples retain their original IDs and Croatian titles", () => {
  const ids = [...cases.map(item => item.id), "no-match", "large-estimate"];
  for (const item of cases) assert.equal(ui.t("example." + item.id), item.title);
  for (const lang of ["hr", "en"]) {
    ui.change(lang);
    for (const id of ids) {
      assert.ok(ui.t("example." + id));
      assert.ok(ui.t("guide." + id));
    }
  }
});

test("changing decimal separators preserves significant digits and the parsed value", () => {
  for (const raw of ["−0,5000", "0,000001", "0,001200e-3", "1,0000000000000002"]) {
    ui.change("en");
    const formatted = ui.decimal(raw);
    assert.equal(formatted, raw.replace(",", "."));
    assert.equal(parseDecimal(formatted), parseDecimal(raw));
    ui.change("hr");
    assert.equal(ui.decimal(formatted), raw);
  }
});

test("localising a reassignment keeps the worker IDs, batch and receipt intact", () => {
  const run = simulate("lang-test", {...cases[0].input, batch_size: 3}, 2);
  run.step();
  run.stopFirst();
  run.finish();
  run.replay();
  const job = run.snapshot();
  const trace = batchTrace(job, "B-001");
  assert.match(explainAssignment(trace), /R1.*R2/);
  ui.change("en");
  assert.match(explainAssignment(trace), /B-001.*W1.*W2/);
  assert.deepEqual(job.replay.before, job.replay.after);
  assert.deepEqual(run.snapshot(), job);
});

test("only the displayed speedup changes, the CSV is language independent", () => {
  const input = {...cases[0].input, batch_size: 3};
  const demo = rows([[10, 11, 12], [5, 6, 7], [20, 21, 22]]);
  const csv = benchmarkCsv(input, demo);
  assert.equal(formatSpeedup(1), "1,000 ×");
  ui.change("en");
  assert.equal(formatSpeedup(1), "1.000 ×");
  assert.equal(formatSpeedup(0.00001), "< 0.001 ×");
  assert.equal(benchmarkCsv(input, demo), csv);
});
