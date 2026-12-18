"use strict";

function mountExperiment() {
  const byId = id => document.getElementById(id);
  const settings = document.querySelectorAll(".sim-preset select");
  for (let count = 1; count <= createSimulation.capacity; count++) {
    byId("pool").add(new Option(String(count), String(count)));
  }
  byId("pool").value = "2";
  let run;
  let nextId = 1;
  const panel = mountSimulationPanel(byId("experiment"), {
    step: () => draw(run.step()),
    finish: () => draw(run.finish()),
    stopFirst: () => draw(run.stopFirst()),
    cancel: () => draw(run.cancel()),
    replay: () => draw(run.replay())
  });

  function draw(job) {
    for (const field of settings) field.disabled = job.status === "running";
    byId("restart").disabled = job.status === "running";
    panel.draw(job);
  }

  function restart() {
    const reference = byId("example").value;
    const input = {
      reference, from: -1, to: 1, points: 5, operators: reference === "exp(x)" ? 1 : 2,
      tolerance: 1e-6, batch_size: Number(byId("size").value)
    };
    run = createSimulation("S-" + nextId++, input, Number(byId("pool").value));
    draw(run.snapshot());
  }

  byId("restart").onclick = restart;
  for (const field of settings) field.onchange = restart;
  restart();
}

mountExperiment();
