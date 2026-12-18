"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "../../..");
const pages = ["web/index.html", "tests/manual/simulation/simulation.html"];

function readPage(name) {
  return fs.readFileSync(path.join(root, name), "utf8");
}

function scriptsIn(html) {
  return [...html.matchAll(/<script defer src="([^"]+)"/g)].map(match => match[1]);
}

function assertLoadOrder(scripts, modules) {
  let previous = -1;
  for (const file of modules) {
    const index = scripts.findIndex(src => src.endsWith("/" + file));
    assert.ok(index >= 0, "Missing script " + file);
    assert.ok(index > previous, "Unexpected load order for " + file);
    previous = index;
  }
}

for (const name of pages) {
  test(name + " loads the shared modules exactly once and has unique static IDs", () => {
    const html = readPage(name);
    const scripts = scriptsIn(html);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(scripts).size, scripts.length);
    assert.equal(new Set(ids).size, ids.length);
    for (const src of scripts) {
      assert.ok(fs.statSync(path.resolve(root, path.dirname(name), src)).isFile(), src);
    }

    const modules = [
      "catalog/data.js", "search/limits.js", "search/input.js", "search/local-engine.js",
      "simulation/coordinator.js", "simulation/run.js", "simulation/panel.js"
    ];
    if (name === "web/index.html") {
      modules.push(
        "simulation/system.js", "catalog/picker.js", "catalog/scenarios.js",
        "search/view.js", "search/form.js", "performance/benchmarks.js", "app.js"
      );
      for (const id of [
        "system-panel", "job-rows", "benchmark-rows", "execution", "sim-size",
        "reference-category", "reference-choice", "reference", "apply-preset", "scenario", "load-scenario"
      ]) {
        assert.ok(ids.includes(id), "Missing element #" + id);
      }
    }
    assertLoadOrder(scripts, modules);
  });
}

test("the browser loads the search checks before the form and starts the app last", () => {
  const scripts = scriptsIn(readPage("web/index.html"));
  assertLoadOrder(scripts, ["search/rules.js", "services/job-status.js", "search/view.js", "search/form.js"]);
  assert.equal(scripts.at(-1), "js/app.js");
});

test("offline stylesheets, fonts and images resolve relative to the file using them", () => {
  for (const name of pages) {
    const html = readPage(name);
    const directory = path.dirname(path.join(root, name));
    for (const [, src] of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) {
      assert.ok(fs.statSync(path.resolve(directory, src)).isFile(), src);
    }
    for (const [, href] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
      const file = path.resolve(directory, href);
      const css = fs.readFileSync(file, "utf8");
      for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        if (url.startsWith("data:")) continue;
        assert.ok(fs.statSync(path.resolve(path.dirname(file), url)).isFile(), url);
      }
    }
  }
});
