"use strict";

// Map trusted identifiers to implementations. User input only selects an exact syntax.
const referenceCatalog = typeof module === "undefined" ? offlineReferences : require("../../data/references.json");
const referenceValues = {
  identity: x => x,
  negate: x => -x,
  double: x => 2 * x,
  successor: x => x + 1,
  square: x => x * x,
  cube: x => x * x * x,
  root: Math.sqrt,
  reciprocal: x => 1 / x,
  exponential: Math.exp,
  decay: x => Math.exp(-x),
  nested: x => Math.exp(Math.exp(x)),
  logarithm: Math.log,
  log1p: Math.log1p,
  sine: Math.sin,
  cosine: Math.cos,
  tangent: Math.tan,
  expMinusLog: x => Math.exp(x) - Math.log(x),
  eMinusLog: x => Math.E - Math.log(x),
  expSquare: x => Math.exp(x * x),
  zero: () => 0,
  one: () => 1,
  euler: () => Math.E,
  pi: () => Math.PI
};

const referenceDomains = {
  real: () => true,
  positive: x => x > 0,
  nonnegative: x => x >= 0,
  nonzero: x => x !== 0,
  aboveMinusOne: x => x > -1,
  // Floating-point cos(pi/2) is close to zero but seldom exactly zero.
  tangent: x => Math.abs(Math.cos(x)) > 1e-12
};

const referenceFunctions = new Map(referenceCatalog.map(entry => [
  entry.syntax, {...entry, value: referenceValues[entry.id], accepts: referenceDomains[entry.domain]}
]));

function parseDecimal(raw) {
  const text = raw.trim().replace("−", "-").replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return NaN;
  return Number(text);
}

function checkInput(input, limits) {
  const {reference, from, to, points, operators, tolerance} = input;
  const fn = referenceFunctions.get(reference);
  if (!fn) return {error: "unsupported_reference"};
  if (!Number.isFinite(from) || !Number.isFinite(to)) return {error: "invalid_bounds"};
  if (from >= to) return {error: "from_must_be_less_than_to"};
  if (!Number.isInteger(points) || points < 2 || points > limits.points) {
    return {error: "invalid_points"};
  }
  if (!Number.isInteger(operators) || operators < 0 || operators > limits.operators) {
    return {error: "invalid_operators"};
  }
  if (!Number.isFinite(tolerance) || tolerance <= 0) return {error: "invalid_tolerance"};

  const samples = [];
  const step = (to - from) / (points - 1);
  for (let i = 0; i < points; i++) {
    // Preserve both endpoints regardless of rounding in the step.
    const x = i === 0 ? from : i === points - 1 ? to : from + step * i;
    if (!Number.isFinite(x) || (i > 0 && x <= samples[i - 1].x)) {
      return {error: "indistinct_points"};
    }
    if (!fn.accepts(x)) return {error: "undefined_reference", x, domain: fn.domain};
    const y = fn.value(x);
    if (!Number.isFinite(y)) return {error: "non_finite_reference", x};
    samples.push({x, y});
  }
  return {samples};
}

if (typeof module !== "undefined") module.exports = {checkInput, parseDecimal};
