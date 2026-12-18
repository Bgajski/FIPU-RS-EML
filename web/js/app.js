"use strict";

// The search form can switch between local evaluation and the in-memory simulation.
const searchClient = createLocalClient(checkInput);
const simulationClient = createSimulationClient();

// Both operator views observe the same simulation.
const setWorkerSettings = mountSystem(simulationClient);
mountArchitecture(simulationClient);
mountWorkerControls(simulationClient);

// The planner can update the growth chart without starting a job.
const showWorkEstimate = mountGrowth();
mountPlanner(simulationClient, showWorkEstimate);
mountSearchForm(searchClient, simulationClient, {setWorkerSettings, showWorkEstimate});

// The import, simulated trials and worked example have separate data sources.
mountBenchmarks();
mountWorkerComparison();
setupBenchmarkSeries();
