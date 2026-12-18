"use strict";

// Render values supplied by the form. Keep job state and event handlers in form.js.
function createSearchView(byId, matches) {
  const decimal = value => ui.decimal(value).replace(/^-/, "−");

  function drawFormula(name) {
    const node = byId("reference-formula");
    const reference = referenceFunctions.get(name);
    node.textContent = reference ? "f(x) = " + name : "f(x) = …";
    if (reference && window.katex) {
      // Only fixed TeX from the allowlist reaches the renderer.
      katex.render("f(x) = \\textcolor{#f4d978}{" + reference.tex + "}", node);
    }
  }

  function drawSamples(samples) {
    const list = byId("samples");
    list.replaceChildren();
    byId("sample-count").textContent = samples.length > 5 ? "(" + samples.length + ")" : "";
    const short = samples.map(point => decimal(Number(point.x.toPrecision(10))));
    const distinct = new Set(short).size === samples.length;
    samples.forEach((point, index) => {
      const item = document.createElement("li");
      item.title = decimal(point.x);
      item.textContent = distinct ? short[index] : item.title;
      list.append(item);
    });
  }

  function drawMatches(items) {
    matches.replaceChildren();
    if (!items.length) ui.bind(matches, () => ui.t("noMatches"));
    for (const item of items) {
      const row = document.createElement("article");
      const expression = document.createElement("code");
      expression.textContent = item.expression;
      const label = document.createElement("span");
      ui.bind(label, () => ui.t("numericalMatch"));
      const error = document.createElement("strong");
      ui.bind(error, () => ui.t("maxErrorLabel") + decimal(item.max_abs_error));
      row.append(expression, label, error);
      matches.append(row);
    }
  }

  return {drawFormula, drawSamples, drawMatches};
}
