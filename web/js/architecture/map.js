"use strict";

// Keep each worker at a fixed position, including when a job uses a smaller pool.
function architectureLayout(count) {
  const capacity = (typeof module === "undefined" ? createSimulation : require("../simulation/run.js")).capacity;
  if (!Number.isInteger(count) || count < 1 || count > capacity) throw new RangeError("worker_count");
  const nodes = [
    {id: "browser", x: 90, y: 49, width: 172, height: 82},
    {id: "coordinator", x: 360, y: 49, width: 196, height: 82},
    {id: "storage", x: 630, y: 49, width: 172, height: 82}
  ];
  for (let i = 0; i < capacity; i++) {
    nodes.push({
      id: "worker-" + (i + 1), x: i % 2 ? 600 : 120,
      y: 137 + Math.floor(i / 2) * 60, width: 232, height: 50
    });
  }
  return nodes;
}

function drawWorkerCounts(workers, planned) {
  const unused = workers.filter(w => w.tone === "unused").length;
  const offline = workers.filter(w => w.tone === "offline").length;
  const working = workers.filter(w => w.batch).length;
  const online = workers.length - unused - offline;
  document.getElementById("arch-online").textContent = ui.t(planned ? "poolSelected" : "poolOnline", online);
  document.getElementById("arch-working").textContent = ui.t("poolWorking", working);
  document.getElementById("arch-offline").textContent = ui.t("poolOffline", offline);
  document.getElementById("arch-unused").textContent = ui.t("poolUnused", unused);
}

function drawArchitectureMap(items) {
  const svg = document.getElementById("arch-map");
  const nodes = architectureLayout(items.length - 3);
  const center = nodes[1];
  drawWorkerCounts(items.slice(3), items[0].planned);
  svg.replaceChildren();
  svg.setAttribute("aria-label",
    items.map(item => [item.name, item.batch, item.detail].filter(Boolean).join(", ")).join(". "));
  const icons = {
    browser: "M1 3 h20 v14 H1 Z M11 17 v4 M6 21 h10 M1 7 h20",
    coordinator: "M7 1 h8 v6 H7 Z M11 7 v5 M4 15 v-3 h14 v3 M1 15 h6 v6 H1 Z M15 15 h6 v6 h-6 Z",
    storage: "M2 5 a9 3.5 0 1 0 18 0 a9 3.5 0 1 0 -18 0 M2 5 v12 a9 3.5 0 0 0 18 0 V5 M2 11 a9 3.5 0 0 0 18 0",
    worker: "M4 4 h14 v14 H4 Z M8 8 h6 v6 H8 Z M8 1 v3 M14 1 v3 M8 18 v3 M14 18 v3 M1 8 h3 M1 14 h3 M18 8 h3 M18 14 h3"
  };

  function link(node, path, text, x, y, tone = "idle") {
    const group = addSvg(svg, "g", {class: "arch-wire " + tone, "data-link": node.id});
    addSvg(group, "path", {d: path});
    if (text) addSvg(group, "text", {x, y}, text);
  }

  const planned = items[0].planned;
  link(nodes[0], "M176 49 H262", planned ? "HTTP" : ui.t("statusLabel"), 219, 39);
  const storage = items[2];
  const labels = {accepted: ui.t("receipt"), duplicate: ui.t("noWrite"), idle: ui.t("receipts")};
  link(nodes[2], "M458 49 H544", planned ? ui.t("localLink") : labels[storage.tone], 501, 39, storage.tone);

  // The central line belongs to the coordinator. Workers never communicate directly.
  addSvg(svg, "path", {class: "arch-trunk", d: "M360 90 V" + nodes.at(-1).y});
  for (const [i, node] of nodes.entries()) {
    if (i < 3) continue;
    const item = items[i];
    const left = node.x < center.x;
    const end = node.x + (left ? 1 : -1) * node.width / 2;
    const label = planned && item.tone === "ready" ? "HTTP" : item.batch;
    link(node, "M360 " + node.y + " H" + end, label, (end + center.x) / 2, node.y - 7, item.tone);
    if (!left) addSvg(svg, "circle", {class: "arch-joint", cx: center.x, cy: node.y, r: 3.5});
  }

  nodes.forEach((node, i) => {
    const item = items[i];
    const role = i < 3 ? node.id : "worker";
    const g = addSvg(svg, "g", {
      class: "arch-node " + role + " " + (item.tone || "idle"),
      "data-node": node.id, transform: "translate(" + node.x + " " + node.y + ")"
    });
    const worker = role === "worker";
    if (worker) g.dataset.workerState = item.tone.split(" ")[0];
    addSvg(g, "rect", {
      x: -node.width / 2, y: -node.height / 2, width: node.width, height: node.height, rx: 6
    });
    const icon = worker ? "translate(-97 -11)" : "translate(-9 -33) scale(.8)";
    addSvg(g, "path", {d: icons[role], transform: icon});
    addSvg(g, "text", {y: worker ? -2 : 5, class: "arch-name"}, item.name);
    addSvg(g, "text", {y: worker ? 16 : 26}, item.detail);
  });
}
if (typeof module !== "undefined") module.exports = architectureLayout;
