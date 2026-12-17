"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const layout = require("../web/js/architecture/map.js");
const {architecturePlan} = require("../web/js/architecture/view.js");

test("the architecture tab loads its own scripts after the SVG helper", () => {
  const html = fs.readFileSync(path.join(__dirname, "../web/index.html"), "utf8");
  for (const part of ['href="#architecture"', 'id="architecture"', 'id="arch-map"', 'href="css/architecture.css"']) {
    assert.equal(html.split(part).length, 2, part);
  }
  let previous = -1;
  for (const file of ["analysis/svg", "architecture/map", "architecture/view", "app"]) {
    const index = html.indexOf('src="js/' + file + '.js"');
    assert.ok(index > previous);
    previous = index;
  }
});

test("one to three workers fit the diagram beside the coordinator and planned store", () => {
  for (const count of [1, 2, 3]) {
    const nodes = layout(count);
    const plan = architecturePlan(count);
    assert.deepEqual(nodes.slice(0, 3).map(n => n.id), ["browser", "coordinator", "storage"]);
    assert.equal(nodes.length, 3 + count);
    assert.equal(plan.length, nodes.length);
    assert.equal(plan[2].name, "SQLite");
    assert.equal(new Set(nodes.slice(3).map(n => n.y)).size, count);
    for (const n of nodes) {
      assert.ok(n.x >= n.width / 2 && n.x + n.width / 2 <= 660);
      assert.ok(n.y >= 41 && n.y + 41 <= 300);
    }
  }
  for (const count of [0, 4, 1.5]) assert.throws(() => layout(count), RangeError);
});
