"use strict";

const ui = (() => {
  const messages = typeof module === "undefined" ? emlMessages : require("./messages.js");
  const storageKey = "eml.language";
  const labels = new WeakMap();
  const views = new Set();
  let language = "hr";

  function t(key, ...values) {
    if (!Object.hasOwn(messages, key)) throw new Error("Missing UI message " + key);
    const template = messages[key][language === "hr" ? 0 : 1];
    return template.replace(/\{(\d+)\}/g, (_, index) => String(values[index]));
  }

  function decimal(value) {
    return language === "hr" ? String(value).replace(".", ",") : String(value).replace(",", ".");
  }

  function numericInputs() {
    for (const id of ["from", "to", "tolerance"]) {
      const field = document.getElementById(id);
      // Keep unfinished input and all significant digits, including trailing zeros.
      if (field && /^[+-−]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(field.value.trim())) {
        field.value = decimal(field.value);
      }
    }
  }

  // Bind the text node itself. Replacing a result removes its old binding automatically.
  function bind(element, render) {
    const node = document.createTextNode(render());
    element.replaceChildren(node);
    labels.set(node, render);
  }

  function mount(root) {
    for (const element of root.querySelectorAll("[data-i18n]")) {
      const node = [...element.childNodes].find(child => child.nodeType === 3 && child.data.trim());
      if (!node) continue;
      const leading = node.data.match(/^\s*/)[0];
      const trailing = node.data.match(/\s*$/)[0];
      const render = () => leading + t(element.dataset.i18n) + trailing;
      labels.set(node, render);
      node.data = render();
    }
    attributes(root);
  }

  function attributes(root) {
    for (const name of ["aria-label", "alt", "title", "data-tag"]) {
      const key = "data-i18n-" + name;
      for (const element of root.querySelectorAll("[" + key + "]")) {
        element.setAttribute(name, t(element.getAttribute(key)));
      }
    }
  }

  function updateButtons() {
    for (const button of document.querySelectorAll("[data-language]")) {
      button.setAttribute("aria-pressed", String(button.dataset.language === language));
    }
  }

  function change(next) {
    if (!["hr", "en"].includes(next) || language === next) return;
    language = next;
    if (typeof document === "undefined") return;
    document.documentElement.lang = language;
    try { localStorage.setItem(storageKey, language); } catch { /* Storage is optional offline. */ }
    updateButtons();
    numericInputs();
    const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const render = labels.get(walker.currentNode);
      if (render) walker.currentNode.data = render();
    }
    attributes(document);
    // Refresh only presentation. Do not mount services, start jobs or reset the form.
    for (const draw of views) draw();
  }

  if (typeof document !== "undefined") {
    // Stand-alone test pages use the shared panel but keep their original language.
    if (document.querySelector("[data-language]")) {
      try { if (localStorage.getItem(storageKey) === "en") language = "en"; } catch { /* Default to Croatian. */ }
    }
    document.documentElement.lang = language;
    mount(document);
    numericInputs();
    for (const button of document.querySelectorAll("[data-language]")) {
      button.addEventListener("click", () => change(button.dataset.language));
    }
    updateButtons();
  }

  return {
    t, decimal, numericInputs, mount, bind, change,
    onChange: draw => views.add(draw),
    get locale() { return language === "hr" ? "hr-HR" : "en-US"; }
  };
})();

if (typeof module !== "undefined") module.exports = ui;
