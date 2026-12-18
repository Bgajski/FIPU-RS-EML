"use strict";

// Optional client for the proposed coordinator contract. Disabled by default.
function createHttpClient(baseUrl, limits, send = fetch) {
  async function request(path, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await send(baseUrl + path, {...options, signal: controller.signal});
      if (!response.ok) throw new Error("http_" + response.status);
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  function createJob(input) {
    // Never automatically replay a create request after an ambiguous failure.
    return request("/jobs", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(input)
    });
  }

  async function getJob(id) {
    // Limit retries to two per read, only for timeouts or transport failures.
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await request("/jobs/" + encodeURIComponent(id), {method: "GET"});
      } catch (error) {
        const transient = error.name === "AbortError" || error instanceof TypeError;
        if (!transient || attempt === 3) throw error;
        await new Promise(resolve => setTimeout(resolve, 200 * attempt));
      }
    }
  }

  async function getLimits() {
    const parse = typeof module === "undefined" ? readCoordinatorLimits :
      require("../search/limits.js").readCoordinatorLimits;
    return parse(await request("/limits", {method: "GET"}));
  }

  return {mode: "http", limits, createJob, getJob, getLimits};
}

// Call explicitly at integration time. An offline page never contacts the network.
createHttpClient.connect = async function (baseUrl, send = fetch) {
  const client = createHttpClient(baseUrl, null, send);
  const limits = await client.getLimits();
  return createHttpClient(baseUrl, limits, send);
};

if (typeof module !== "undefined") module.exports = createHttpClient;
