"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

for (const name of ["web/index.html", "tests/simulation.html"]) {
  test(name + " loads the shared modules exactly once and has unique static IDs", () => {
    const file = path.join(__dirname, "..", name);
    const html = fs.readFileSync(file, "utf8");
    const scripts = [...html.matchAll(/<script defer src="([^"]+)"/g)].map(m => m[1]);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(scripts).size, scripts.length);
    assert.equal(new Set(ids).size, ids.length);
    for (const src of scripts) assert.ok(fs.existsSync(path.resolve(path.dirname(file), src)),src);
    const modules = ["catalog/data.js", "search-input.js", "local-engine.js",
      "simulation/coordinator.js", "simulation/run.js", "simulation/panel.js"];
    if (name.startsWith("web/")) {
      modules.push("simulation/system.js", "catalog/picker.js", "catalog/scenarios.js", "search-form.js", "benchmarks.js", "app.js");
      for (const id of ["system-panel","job-rows","benchmark-rows","execution","sim-size",
        "reference-category","reference-choice","reference","apply-preset","scenario","load-scenario"]) assert.ok(ids.includes(id));
    }
    const indexes = modules.map(suffix => scripts.findIndex(src => src.endsWith("/" + suffix)));
    assert.ok(indexes.every(i => i >= 0));
    assert.deepEqual(indexes, [...indexes].sort((a,b) => a-b));
  });
}
