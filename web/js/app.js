"use strict";

// Keep phase 1 available while exercising the coordinator in memory.
const searchClient = createLocalClient(checkInput);
const simulationClient = createSimulationClient();
const setWorkerSettings = mountSystem(simulationClient);
mountArchitecture(simulationClient);
mountWorkerControls(simulationClient);
const showWorkEstimate = mountGrowth();
mountPlanner(simulationClient, showWorkEstimate);
mountSearchForm(searchClient, simulationClient, {setWorkerSettings, showWorkEstimate});

// Only real coordinator runs belong in this view.
mountBenchmarks();
mountWorkerComparison();
setupBenchmarkSeries();
