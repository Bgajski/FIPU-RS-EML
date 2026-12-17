"use strict";

// Switch only this binding once the coordinator implements the agreed contract.
// Alternative for a same-origin API: createHttpClient("/api", {operators: 2, points: 101})
const searchClient = createLocalClient(checkInput);
mountSearchForm(searchClient);
mountGrowth();
