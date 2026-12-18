"use strict";

// Coordinates are in the SVG viewBox. A worker only connects to the coordinator.
function architectureLayout(count) {
  const rows = {1: [110], 2: [63, 227], 3: [46, 150, 254]};
  if (!Number.isInteger(count) || count < 1 || count > 3) throw new RangeError("worker_count");
  const nodes = [
    {id: "browser", x: 77, y: 110, width: 146},
    {id: "coordinator", x: 310, y: 110, width: 172},
    {id: "storage", x: 310, y: 251, width: 172}
  ];
  rows[count].forEach((y, index) => {
    nodes.push({id: "worker-" + (index + 1), x: 571, y, width: 168});
  });
  return nodes;
}

function drawArchitectureMap(items) {
  const svg = document.getElementById("arch-map");
  const nodes = architectureLayout(items.length - 3);
  const center = nodes[1];
  svg.replaceChildren();
  svg.setAttribute("aria-label", items.map(item => item.name + ", " + item.detail).join(". "));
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
  link(nodes[0], "M150 110 H224", planned ? "HTTP" : ui.t("statusLabel"), 187, 100);
  const storage = items[2];
  const labels = {accepted: ui.t("receipt"), duplicate: ui.t("noWrite"), idle: ui.t("receipts")};
  link(nodes[2], "M310 151 V210", planned ? ui.t("localLink") : labels[storage.tone], 349, 185, storage.tone);
  for (const [i, node] of nodes.entries()) {
    if (i < 3) continue;
    const start = center.y + (node.y - center.y) * 0.19;
    const path = "M396 " + start + " C438 " + start + " 443 " + node.y + " 487 " + node.y;
    const item = items[i];
    link(node, path, planned ? "HTTP" : item.batch, 441, (start + node.y) / 2 - 12, item.tone);
  }

  nodes.forEach((node, i) => {
    const item = items[i];
    const role = i < 3 ? node.id : "worker";
    const g = addSvg(svg, "g", {
      class: "arch-node " + role + " " + (item.tone || "idle"),
      "data-node": node.id, transform: "translate(" + node.x + " " + node.y + ")"
    });
    addSvg(g, "rect", {x: -node.width / 2, y: -41, width: node.width, height: 82, rx: 7});
    addSvg(g, "path", {d: icons[role], transform: "translate(-9 -33) scale(.8)"});
    addSvg(g, "text", {y: 5, class: "arch-name"}, item.name);
    addSvg(g, "text", {y: 26}, item.detail);
  });
}
if (typeof module !== "undefined") module.exports = architectureLayout;
