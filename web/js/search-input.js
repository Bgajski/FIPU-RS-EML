"use strict";

// Only these exact input strings can select a function and a formula.
const referenceFunctions = new Map([
  ["x",           { tex: "x",         value: x => x }],
  ["1",           { tex: "1",         value: () => 1 }],
  ["exp(x)",      { tex: "e^x",       value: Math.exp }],
  ["exp(exp(x))", { tex: "e^{e^x}",   value: x => Math.exp(Math.exp(x)) }],
  ["ln(x)",       { tex: "\\ln(x)",   value: Math.log }],
  ["x^2",         { tex: "x^2",       value: x => x * x }]
]);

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
    const y = fn.value(x);
    if (!Number.isFinite(y)) {
      return {error: reference === "ln(x)" && x <= 0 ? "undefined_reference" : "non_finite_reference", x};
    }
    samples.push({x, y});
  }
  return {samples};
}

if (typeof module !== "undefined") module.exports = {checkInput, parseDecimal};
