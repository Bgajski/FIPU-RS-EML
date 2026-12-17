"use strict";

function addSvg(parent, tag, attributes, text) {
  const node = document.createElementNS(
    "http://www.w3.org/2000/svg",
    tag
  );

  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }

  if (text !== undefined) {
    node.textContent = text;
  }

  parent.append(node);

  return node;
}