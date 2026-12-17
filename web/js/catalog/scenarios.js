"use strict";

// Guides describe expected outcomes. Only the selected search computes the results.
const scenarioGuides = {
  "exp-basic": "Pokreni pretragu. Među šest kandidata očekuje se jedan nalaz, E(x,1).",
  "exp-nested": "Pokreni pretragu. Među 22 kandidata potraži E(E(x,1),1) i otvori njegovo stablo.",
  "square-two": "U točkama 0 i 1 izraz x ima iste vrijednosti kao x². Pokreni pretragu pa usporedi s primjerom 06.",
  "strict-boundary": "Pogreška izraza x iznosi 1. Pri toleranciji 1 prolazi samo konstanta 1. Usporedi s primjerom 07.",
  "worker-loss": "Odaberi „Prvi korak”, zatim „Zaustavi radnika 1” i „Završi”. Radnik 2 preuzima paket B-001 nakon isteka dodjele.",
  "square-three": "Srednja točka x = 0,5 otkriva pogrešku 0,25. Sada nijedan kandidat ne prolazi.",
  "strict-above": "Uz toleranciju 1,00001 prolaze i x i 1. Usporedi s primjerom 04.",
  "equal-bounds": "Granice su jednake. Obrazac treba zaustaviti pokretanje dok ne promijeniš interval.",
  "invalid-log": "Logaritam nije definiran pri x = −1. Učitaj preporučene postavke za valjan interval.",
  "reference-overflow": "Vrijednost exp(710) prelazi raspon konačnih brojeva. Obrazac zaustavlja pokretanje.",
  "candidate-overflow": "Pri x = 710 izrazi E(x,x) i E(x,1) uzrokuju preljev. U analizi kandidata provjeri oba ishoda.",
  "duplicate-submission": "Odaberi „Prvi korak”, „Završi” i „Ponovi predaju”. Provjeri ostaju li jedan nalaz i dva dovršena paketa.",
  "cancel-and-reset": "Odaberi „Prvi korak” i „Otkaži”. Vrati se na pretragu i pokreni novi posao. Provjeri njegovu oznaku.",
  "no-match": "Za ln(x) uz zadane postavke nijedan od 22 kandidata ne zadovoljava toleranciju.",
  "large-estimate": "Procjena za 7 operatora i 101 točku. Graf prikazuje mogući broj provjera bez pokretanja pretrage."
};

function mountScenarios(loadSearch, showWorkEstimate) {
  const byId = id => document.getElementById(id);
  const menu = byId("scenario");
  const button = byId("load-scenario");
  const state = byId("scenario-state");
  const examples = [...offlineScenarios, {
    id: "no-match", number: "14", title: "Pretraga bez nalaza",
    input: {reference: "ln(x)", ...referenceFunctions.get("ln(x)").preset},
    execution: {workers: 2, batch_size: 3}
  }];
  if (showWorkEstimate) {
    examples.push({
      id: "large-estimate", number: "15", title: "Velika pretraga · procjena",
      estimate: {operators: 7, points: 101, batch_size: 500}
    });
  }
  if (!loadSearch) byId("scenario-controls").hidden = true;
  const placeholder = new Option("Odaberi primjer…", "", true, true);
  placeholder.disabled = true;
  menu.add(placeholder);
  for (const example of examples) menu.add(new Option(example.number + " · " + example.title, example.id));

  function preview() {
    const example = examples.find(item => item.id === menu.value);
    const guide = byId("scenario-guide");
    state.textContent = "";
    button.disabled = !example;
    button.textContent = example?.estimate ? "Otvori graf" : "Učitaj primjer";
    if (!example) {
      guide.textContent = "Istraži uzorkovanje, toleranciju, ispad radnika i ponovljenu predaju paketa.";
      return;
    }
    const {input, execution, estimate} = example;
    const decimal = value => String(value).replace(".", ",").replace(/^-/, "−");
    guide.textContent = estimate ? scenarioGuides[menu.value] :
      input.reference + " · [" + decimal(input.from) + ", " + decimal(input.to) + "] · " +
      "Broj točaka " + input.points + " · Radnici " + execution.workers + " · Veličina paketa " + execution.batch_size;
  }

  menu.addEventListener("change", preview);
  button.addEventListener("click", () => {
    const example = examples.find(item => item.id === menu.value);
    if (example.estimate) return showWorkEstimate(example.estimate);
    loadSearch(example);
    state.textContent = "Primjer je učitan";
    byId("scenario-guide").textContent = scenarioGuides[menu.value];
  });

  function clear() {
    if (!menu.value) return;
    menu.selectedIndex = 0;
    preview();
  }

  preview();
  return {clear};
}
