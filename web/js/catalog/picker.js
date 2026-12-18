"use strict";

const categoryNames = {
  basic: "Osnovne", powers: "Potencije i korijeni", exponential: "Eksponencijalne",
  logarithmic: "Logaritamske", trigonometric: "Trigonometrijske",
  composite: "Složene", constants: "Konstante"
};

const domainMessages = {
  real: "Domena je skup realnih brojeva.",
  positive: "Vrijedi samo za x > 0.",
  nonnegative: "Vrijedi samo za x ≥ 0.",
  nonzero: "Vrijedi samo za x ≠ 0.",
  aboveMinusOne: "Vrijedi samo za x > −1.",
  tangent: "Za tan(x) mora vrijediti |cos(x)| > 10⁻¹²."
};

function mountReferencePicker(form, updateForm) {
  const byId = id => document.getElementById(id);
  const fields = form.elements;
  const category = byId("reference-category");
  const choice = byId("reference-choice");
  const text = fields.reference;
  const toggle = byId("toggle-reference");
  const apply = byId("apply-preset");
  const edit = byId("edit-preset");
  const parameters = ["from", "to", "points", "operators", "tolerance"];

  for (const [key, name] of Object.entries(categoryNames)) category.add(new Option(name, key));
  for (const entry of referenceCatalog) {
    byId("reference-suggestions").append(new Option(entry.syntax, entry.syntax));
  }

  function showManual(manual) {
    category.disabled = manual;
    choice.hidden = manual;
    text.hidden = !manual;
    byId("reference-label").htmlFor = manual ? text.id : choice.id;
    toggle.textContent = manual ? "Iz kataloga" : "Ručni unos";
  }

  function fillChoices() {
    choice.replaceChildren();
    for (const entry of referenceCatalog) {
      if (!category.value || entry.category === category.value) {
        choice.add(new Option(entry.syntax, entry.syntax));
      }
    }
  }

  function writeParameters(values) {
    for (const key of parameters) fields[key].value = String(values[key]).replace(".", ",");
  }

  function selectEntry() {
    text.value = choice.value;
    writeParameters(referenceFunctions.get(choice.value).preset);
  }

  function load(input) {
    showManual(false);
    category.value = referenceFunctions.get(input.reference).category;
    fillChoices();
    text.value = choice.value = input.reference;
    writeParameters(input);
  }

  function describe(input) {
    const entry = referenceFunctions.get(input.reference);
    if (!text.hidden) category.value = entry?.category || "";
    const recommended = entry && parameters.every(key => input[key] === entry.preset[key]);
    const hint = byId("syntax");
    hint.textContent = entry ? domainMessages[entry.domain] : "Podržani su samo zapisi iz kataloga.";
    if (entry?.category === "trigonometric") {
      hint.textContent = entry.id === "tangent" ? "Radijani · |cos(x)| > 10⁻¹²" : "Svi realni brojevi · radijani";
    }
    byId("preset-state").textContent = !entry ? "Nepoznata funkcija" :
      recommended ? "Preporučene postavke" : "Prilagođeno";
    apply.hidden = !entry || recommended;
    edit.hidden = !recommended;
  }

  // The form's bubbling input handler validates once, after the controls agree.
  category.addEventListener("input", () => {
    const active = referenceFunctions.get(text.value.trim());
    fillChoices();
    if (active && (!category.value || active.category === category.value)) choice.value = active.syntax;
    else selectEntry();
  });
  choice.addEventListener("input", selectEntry);

  // Apply defaults only when the text selects a different supported entry.
  // Never write to the next field on blur while the user is already editing it.
  let previousSyntax;
  text.addEventListener("focus", () => { previousSyntax = text.value.trim(); });
  text.addEventListener("input", () => {
    const entry = referenceFunctions.get(text.value.trim());
    if (text.hidden || !entry || entry.syntax === previousSyntax) return;
    previousSyntax = entry.syntax;
    writeParameters(entry.preset);
  });
  toggle.addEventListener("click", () => {
    const manual = text.hidden;
    showManual(manual);
    if (manual) {
      text.select();
    } else {
      const active = referenceFunctions.get(text.value.trim());
      const previous = referenceFunctions.get(choice.value);
      const entry = active || previous;
      category.value = entry.category;
      fillChoices();
      text.value = choice.value = entry.syntax;
      choice.focus();
    }
    updateForm();
  });
  apply.addEventListener("click", () => {
    writeParameters(referenceFunctions.get(text.value.trim()).preset);
    text.dispatchEvent(new Event("input", {bubbles: true}));
    fields.from.focus();
  });
  edit.addEventListener("click", () => fields.from.select());

  function reset() {
    showManual(false);
    category.value = "";
    fillChoices();
    choice.value = text.value = text.defaultValue;
  }

  reset();
  return {describe, load, reset};
}
