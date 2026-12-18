"use strict";

function mountSearchGuidance(form, limits) {
  const byId = id => document.getElementById(id);
  const fields = form.elements;
  const feedback = byId("feedback");
  const repair = byId("repair-count");
  const advice = byId("search-advice");
  const counts = [fields.points, fields.operators];
  const decimal = value => String(value).replace(".", ",").replace(/^-/, "−");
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
    label.textContent = min === max ? "samo " + min : min + "–" + max;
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
    return short === best || short <= tolerance ? decimal(best) : "oko " + decimal(short);
  }

  function describeError(input, result) {
    const {from, to, reference, points, operators} = input;
    const bounds = [fields.from, fields.to];
    const location = result.x === from ? [fields.from] : result.x === to ? [fields.to] : bounds;
    const x = decimal(result.x);
    switch (result.error) {
      case "unsupported_reference":
        return [[fields.reference], "Odaberi funkciju iz kataloga ili upiši njezin točan zapis."];
      case "invalid_bounds":
        return [bounds.filter(field => !Number.isFinite(input[field.name])), "Unesi konačan broj za svaku granicu intervala."];
      case "from_must_be_less_than_to":
        return [bounds, from === to ? "Jednake granice daju samo jednu točku. Povećaj gornju granicu." :
          "Donja granica mora biti manja od gornje. Zamijeni granice intervala."];
      case "invalid_points":
        if (!Number.isInteger(points)) return [[fields.points], "Broj točaka mora biti cijeli broj."];
        if (points < 2) return countError(fields.points, 2, "Za oba kraja intervala potrebne su najmanje dvije različite točke.");
        return countError(fields.points, limits.points, "Najveći dopušteni broj točaka u ovom načinu rada iznosi " + limits.points + ".");
      case "invalid_operators":
        if (!Number.isInteger(operators)) return [[fields.operators], "Broj primjena operatora E mora biti cijeli broj."];
        if (operators < 0) return countError(fields.operators, result.minimum, "Broj primjena operatora E ne može biti negativan.");
        return countError(fields.operators, limits.operators, "Ovaj način rada podržava do " + limits.operators +
          " operatora E. Veće pretrage možeš procijeniti u prikazu „Rast izraza”.");
      case "too_few_operators":
        return countError(fields.operators, result.minimum,
          (result.minimum === 1 ? "Za ovaj uzorak treba barem jedan operator E." : "Za ovaj uzorak trebaju dva operatora E.") +
          " Uz upisanu granicu najbolji kandidat ima pogrešku " + bestError(result.best, input.tolerance) +
          ", a traži se manje od " + decimal(input.tolerance) + ".");
      case "invalid_tolerance":
        return [[fields.tolerance], "Tolerancija mora biti pozitivan konačan broj. Čak ni pogreška 0 nije manja od 0."];
      case "indistinct_points":
        return [[...bounds, fields.points], "Neke se točke zbog zaokruživanja ne mogu razlikovati. Proširi interval ili smanji broj točaka."];
      case "zero_in_interval":
        return [bounds, "Interval prelazi preko nule, a dijeljenje nulom nije definirano. Odaberi granice istog predznaka."];
      case "tangent_pole":
        return [bounds, "Između granica nalazi se točka u kojoj je cos(x) = 0. Tada tan(x) nije definiran. Skrati ili pomakni interval."];
      case "undefined_reference": {
        const reasons = {
          positive: "Argument logaritma mora biti pozitivan. Odaberi x > 0.",
          aboveMinusOne: "Za ln(1+x) mora vrijediti 1 + x > 0. Odaberi x > −1.",
          nonnegative: "Kvadratni korijen negativnog broja nije realan. Odaberi x ≥ 0.",
          nonzero: "Dijeljenje nulom nije definirano. Za 1/x odaberi interval u kojem je x ≠ 0.",
          tangent: "Za pouzdan izračun tan(x) mora vrijediti |cos(x)| > 10⁻¹²."
        };
        const reason = result.domain === "tangent" ? "Preblizu polu tangensa" : "Funkcija " + reference + " nije definirana";
        return [location, reason + " pri x = " + x + ". " + reasons[result.domain]];
      }
      case "non_finite_reference":
        return [location, "Vrijednost " + reference + " pri x = " + x + " prelazi raspon konačnih brojeva. Promijeni interval."];
      default:
        return [[], ""];
    }
  }

  function warning(input, result) {
    if (result.error) return "";
    const notes = [];
    if (result.noMatch) {
      notes.push("Nema podudaranja do " + limits.operators + " operatora. Uz odabranu granicu najbolji kandidat ima pogrešku " +
        bestError(result.best, input.tolerance) + ". Prag je " + decimal(input.tolerance) +
        ". Pokreni pretragu za analizu odbačenih kandidata.");
    } else if (result.allPass) {
      notes.push("Svi kandidati s konačnom pogreškom prolaze. Smanji toleranciju za strožu usporedbu.");
    }
    if (input.points === 2) notes.push("Provjeravaju se samo krajevi intervala. Dodaj treću točku za provjeru sredine.");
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
    if (suggestion) repair.textContent = "Postavi na " + suggestion.value;
    advice.textContent = warning(input, result);
  }

  return {draw};
}
