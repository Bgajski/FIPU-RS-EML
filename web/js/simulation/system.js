"use strict";

function mountSystem(client) {
  const byId = id => document.getElementById(id);
  const target = byId("system-panel");
  const panel = mountSimulationPanel(target, client.actions);

  client.subscribe(job => {
    if (!job) return;
    byId("system-intro").hidden = true;
    target.hidden = false;
    panel.draw(job);
  });
}
