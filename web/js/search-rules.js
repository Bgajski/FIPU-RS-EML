"use strict";

// Endpoints have already passed sample validation. Check for poles between them.
function intervalProblem({reference, from, to}) {
  if (reference === "1/x" && from < 0 && to > 0) return "zero_in_interval";
  if (reference === "tan(x)") {
    // At least one pole per period. Over a shorter interval look for a sign change.
    if (to - from >= Math.PI || Math.sign(Math.cos(from)) !== Math.sign(Math.cos(to))) {
      return "tangent_pole";
    }
  }
  return null;
}

function planSearch(input, limits, local) {
  const validate = typeof module === "undefined" ? checkInput : require("./search-input.js").checkInput;
  const {operators, tolerance} = input;
  const validCount = Number.isInteger(operators) && operators >= 0 && operators <= limits.operators;
  // The sample is independent of the operator count. Keep the true minimum visible
  // even when the user has just cleared that field or entered an invalid count.
  const result = validate(validCount ? input : {...input, operators: 0}, limits);
  if (result.error) return {...result, minimum: 0};
  const problem = intervalProblem(input);
  if (problem) return {error: problem, minimum: 0};

  // Bound this educational check to the small, offline model. Do not precompute HTTP searches.
  let guide = {minimum: 0};
  const offline = (typeof module === "undefined" ? searchLimits : require("./search-limits.js").searchLimits).offline;
  if (local && limits.operators <= offline.operators && limits.points <= offline.points) {
    const engine = typeof module === "undefined" ? localEngine : require("./local-engine.js");
    guide = engine.operatorGuide(result.samples, tolerance, operators, limits.operators);
  }
  const plan = {...guide, samples: result.samples};
  if (!validCount) return {...plan, error: "invalid_operators"};
  if (operators < guide.minimum) return {...plan, error: "too_few_operators"};
  return plan;
}

if (typeof module !== "undefined") module.exports = planSearch;
