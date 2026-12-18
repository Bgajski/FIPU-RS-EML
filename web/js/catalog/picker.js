"use strict";

const categoryNames = {
  basic: "basic", powers: "powers", exponential: "exponential",
  logarithmic: "logarithmicFunctions", trigonometric: "trigonometric",
  composite: "composite", constants: "constants"
};

const domainMessages = {
  real: "realDomain",
  positive: "positiveDomain",
  nonnegative: "nonnegativeDomain",
  nonzero: "nonzeroDomain",
  aboveMinusOne: "shiftedDomain",
  tangent: "tangentDomain"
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

  for (const [key, message] of Object.entries(categoryNames)) category.add(new Option(ui.t(message), key));
  ui.onChange(() => {
    for (const option of category.options) {
      if (option.value) option.textContent = ui.t(categoryNames[option.value]);
    }
  });
  for (const entry of referenceCatalog) {
    byId("reference-suggestions").append(new Option(entry.syntax, entry.syntax));
  }

  function showManual(manual) {
    category.disabled = manual;
    choice.hidden = manual;
    text.hidden = !manual;
    byId("reference-label").htmlFor = manual ? text.id : choice.id;
    ui.bind(toggle, () => manual ? ui.t("useCatalog") : ui.t("manual"));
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
    for (const key of parameters) fields[key].value = ui.decimal(values[key]);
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
    hint.textContent = entry ? ui.t(domainMessages[entry.domain]) : ui.t("onlyCatalog");
    if (entry?.category === "trigonometric") {
      hint.textContent = entry.id === "tangent" ? ui.t("tangentRadians") : ui.t("allRadians");
    }
    byId("preset-state").textContent = !entry ? ui.t("unknownFunction") :
      recommended ? ui.t("recommended") : ui.t("custom");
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
