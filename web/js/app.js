"use strict";

// Keep phase 1 available while exercising the coordinator in memory.
const searchClient = createLocalClient(checkInput);
const simulationClient = createSimulationClient();
mountSystem(simulationClient);
mountArchitecture(simulationClient);
mountSearchForm(searchClient, simulationClient);
mountGrowth();

// Only real coordinator runs belong in this view.
mountBenchmarks();
mountWorkerComparison();
setupBenchmarkSeries();
