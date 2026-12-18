"use strict";

function mountSearchGuidance(form, limits) {
  const byId = id => document.getElementById(id);
  const fields = form.elements;
  const feedback = byId("feedback");
  const repair = byId("repair-count");
  const advice = byId("search-advice");
  const counts = [fields.points, fields.operators];
  const decimal = value => ui.decimal(value).replace(/^-/, "−");
  let suggestion;

  function writeCount(field, value) {
    field.value = String(value);
    field.dispatchEvent(new Event("input", {bubbles: true}));
  }

  for (const field of counts) {
    for (const button of field.parentElement.querySelectorAll("button")) {
      button.addEventListener("click", () => {
        const step = Number(button.dataset.step);
        const value = Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : Number(field.min);
        const next = step > 0 ? Math.floor(value) + 1 : Math.ceil(value) - 1;
        writeCount(field, Math.min(Number(field.max), Math.max(Number(field.min), next)));
      });
    }
  }

  repair.addEventListener("click", () => {
    if (!suggestion) return;
    const {field, value} = suggestion;
    writeCount(field, value);
    field.focus();
  });

  function showRange(field, label) {
    const min = Number(field.min);
    const max = Number(field.max);
    const value = field.valueAsNumber;
    label.textContent = min === max ? ui.t("only") + min : min + "–" + max;
    field.previousElementSibling.disabled = value <= min;
    field.nextElementSibling.disabled = value >= max;
  }

  function countError(field, value, message) {
    suggestion = {field, value};
    return [[field], message];
  }

  // Use the full value whenever rounding would obscure the strict boundary.
  function bestError(best, tolerance) {
    const short = Number(best.toPrecision(6));
    return short === best || short <= tolerance ? decimal(best) : ui.t("about") + decimal(short);
  }

  function describeError(input, result) {
    const {from, to, reference, points, operators} = input;
    const bounds = [fields.from, fields.to];
    const location = result.x === from ? [fields.from] : result.x === to ? [fields.to] : bounds;
    const x = decimal(result.x);
    switch (result.error) {
      case "unsupported_reference":
        return [[fields.reference], ui.t("unsupportedReference")];
      case "invalid_bounds":
        return [bounds.filter(field => !Number.isFinite(input[field.name])), ui.t("finiteBounds")];
      case "from_must_be_less_than_to":
        return [bounds, from === to ? ui.t("equalBounds") :
          ui.t("swappedBounds")];
      case "invalid_points":
        if (!Number.isInteger(points)) return [[fields.points], ui.t("wholePoints")];
        if (points < 2) return countError(fields.points, 2, ui.t("minPoints"));
        return countError(fields.points, limits.points, ui.t("maxPoints", limits.points));
      case "invalid_operators":
        if (!Number.isInteger(operators)) return [[fields.operators], ui.t("wholeOperators")];
        if (operators < 0) return countError(fields.operators, result.minimum, ui.t("negativeOperators"));
        return countError(fields.operators, limits.operators, ui.t("maxOperators", limits.operators));
      case "too_few_operators":
        return countError(fields.operators, result.minimum,
          (result.minimum === 1 ? ui.t("needOne") : ui.t("needTwo")) +
          ui.t("operatorHint", bestError(result.best, input.tolerance), decimal(input.tolerance)));
      case "invalid_tolerance":
        return [[fields.tolerance], ui.t("positiveTolerance")];
      case "indistinct_points":
        return [[...bounds, fields.points], ui.t("distinctPoints")];
      case "zero_in_interval":
        return [bounds, ui.t("divisionByZero")];
      case "tangent_pole":
        return [bounds, ui.t("tangentPole")];
      case "undefined_reference": {
        const reasons = {
          positive: ui.t("logArgument"),
          aboveMinusOne: ui.t("logSum"),
          nonnegative: ui.t("negativeRoot"),
          nonzero: ui.t("reciprocal"),
          tangent: ui.t("tangentMargin")
        };
        const reason = result.domain === "tangent" ? ui.t("nearPole") : ui.t("undefinedFunction", reference);
        return [location, reason + ui.t("atPoint") + x + ". " + reasons[result.domain]];
      }
      case "non_finite_reference":
        return [location, ui.t("referenceOverflow", reference, x)];
      default:
        return [[], ""];
    }
  }

  function warning(input, result) {
    if (result.error) return "";
    const notes = [];
    if (result.noMatch) {
      notes.push(ui.t("noMatchingCandidate", limits.operators,
        bestError(result.best, input.tolerance), decimal(input.tolerance)));
    } else if (result.allPass) {
      notes.push(ui.t("tooLoose"));
    }
    if (input.points === 2) notes.push(ui.t("endpoints"));
    return notes.join(" ");
  }

  function draw(input, result) {
    fields.operators.min = String(result.minimum);
    showRange(fields.points, byId("point-range"));
    showRange(fields.operators, byId("operator-range"));
    suggestion = null;
    const [invalid, message] = describeError(input, result);
    for (const field of form.querySelectorAll("input")) {
      field.setAttribute("aria-invalid", String(invalid.includes(field)));
    }
    feedback.textContent = message;
    repair.hidden = !suggestion;
    if (suggestion) repair.textContent = ui.t("setTo") + suggestion.value;
    form.dispatchEvent(new CustomEvent("search-validated", {
      detail: {input, invalid: Boolean(result.error)}
    }));
    advice.textContent = warning(input, result);
  }

  return {draw};
}
