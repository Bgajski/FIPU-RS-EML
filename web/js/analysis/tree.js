"use strict";

// Reserve half of the parent's horizontal space
// for each ordered child.
function drawExpressionTree(tree, x) {
  const svg = document.getElementById("expression-tree");

  svg.replaceChildren();

  const edges = addSvg(svg, "g", {
    stroke: "#a6bbc8",
    "stroke-width": 1.6
  });

  const nodes = addSvg(svg, "g", {
    "text-anchor": "middle"
  });

  function depth(node) {
    return node.left
      ? 1 + Math.max(depth(node.left), depth(node.right))
      : 0;
  }

  const height = depth(tree);

  function visit(node, low, high, level) {
    const cx = (low + high) / 2;

    const cy = height === 0
      ? 85
      : 22 + level * (128 / height);

    const result = localEngine.evaluate(node, x);

    const fill = result.reason
      ? "#ffb8a8"
      : node.left
        ? "#f4d978"
        : "#c7ebf7";

    if (node.left) {
      for (const child of [
        visit(node.left, low, cx, level + 1),
        visit(node.right, cx, high, level + 1)
      ]) {
        addSvg(edges, "line", {
          x1: cx,
          y1: cy,
          x2: child.cx,
          y2: child.cy
        });
      }
    }

    const group = addSvg(nodes, "g", {
      transform: "translate(" + cx + "," + cy + ")"
    });

    addSvg(group, "circle", {
      r: 17,
      fill
    });

    addSvg(group, "text", {
      y: 6,
      "font-size": 18,
      fill: "#212631",
      "font-weight": "bold"
    }, node.left ? "E" : node.expression);

    const display = result.reason
      ? "nedef."
      : formatNumber(result.value, 5);

    addSvg(group, "text", {
      y: 34,
      "font-size": 15,
      "paint-order": "stroke",
      stroke: "#2b2c31",
      "stroke-width": 5,
      fill: result.reason ? "#ffbfad" : "white"
    }, display);

    addSvg(
      group,
      "title",
      {},
      node.expression + " = " + formatNumber(result.value, 16)
    );

    return {cx, cy};
  }

  visit(tree, 0, 520, 0);

  const result = localEngine.evaluate(tree, x);

  let calculation =
    "Vrijednost lista je " + formatNumber(result.value) + ".";

  if (tree.left) {
    const a = localEngine.evaluate(tree.left, x);
    const b = localEngine.evaluate(tree.right, x);

    if (a.reason || b.reason) {
      calculation = "Podstablo nema konačnu vrijednost.";
    } else if (b.value <= 0) {
      calculation =
        "ln(" + formatNumber(b.value) +
        ") nije definiran u skupu realnih brojeva.";
    } else if (result.reason) {
      calculation =
        "Vrijednost prelazi raspon konačnih brojeva.";
    } else {
      calculation =
        "exp(" + formatNumber(a.value) +
        ") − ln(" + formatNumber(b.value) +
        ") ≈ " + formatNumber(result.value);
    }
  }

  document.getElementById("calculation").textContent =
    calculation;

  svg.setAttribute(
    "aria-label",
    "Stablo izraza " + tree.expression +
    " za x = " + formatNumber(x) +
    ". " + calculation
  );
}