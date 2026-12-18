"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const compare = require("../../../web/js/performance/speedup.js");
const rows = require("../../../web/js/performance/benchmarks.js").rows;
const times = rows([[10000,8000,12000],[4000,6000,5000],[25000,21000,20000]]);

test("one fifth serial work limits the projected speedup on three workers", () => {
  const data = compare(times, 129958, 20);
  assert.equal(data[0].model, 1);
  assert.ok(Math.abs(data[1].model - 5/3) < 1e-12);
  assert.ok(Math.abs(data[2].model - 15/7) < 1e-12);
  assert.deepEqual(data.map(r => r.ideal), [1,2,3]);
});

test("model changes leave observations and throughput intact", () => {
  const ideal = compare(times, 129958, 0);
  const serial = compare(times, 129958, 100);
  assert.deepEqual(ideal.map(r => r.model), [1,2,3]);
  assert.deepEqual(serial.map(r => r.model), [1,1,1]);
  assert.deepEqual(ideal.map(r => r.speedup), serial.map(r => r.speedup));
  assert.equal(ideal[1].throughput, 129958 / 5);
  assert.equal(ideal[1].throughput, serial[1].throughput);
  assert.equal(ideal[2].speedup, 10 / 21);
});

test("speedup compares exact medians, including a small slowdown", () => {
  const data = rows([[1, 1.001, 2], [1, 1.0011, 3], [1, 1.002, 2]]);
  const series = compare(data, 6, 25);
  assert.ok(series[1].speedup < 1);
  assert.equal(series[2].speedup, 1.001 / 1.002);
});

test("the serial fraction must be a whole percent between zero and one hundred", () => {
  for (const n of [-1, 1.2, 101, NaN]) assert.throws(() => compare(times, 6, n));
  assert.throws(() => compare(times, 0, 20));
});
