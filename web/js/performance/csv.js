"use strict";

// Keep numbers numeric. Treat imported identifiers as text even in spreadsheets.
function csvCell(value) {
  if (typeof value === "number") return String(value);
  let text = String(value).replace(/[\r\n\t]+/g, " ");
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function benchmarkCsv(input, exampleRows, runs) {
  const summarize = typeof module === "undefined" ? summarizeBenchmarks : require("../benchmarks.js");
  const estimate = typeof module === "undefined" ? estimateWork : require("../analysis/workload.js");
  const demo = runs === undefined;
  const rows = demo ? exampleRows : summarize(runs);
  if (rows.length !== 3) throw new Error("empty_series");
  const settings = demo ? input : runs[0].input;
  const {reference, from, to, points, operators, tolerance, batch_size} = settings;
  const total = estimate(operators, points, batch_size).at(-1).total;
  const lines = [
    "source,machine_id,job_id,workers,repetition,elapsed_ms,median_ms,speedup," +
    "reference,from,to,points,operators,tolerance,batch_size,candidates,throughput_per_s"
  ];
  for (const row of rows) {
    row.elapsed_ms.forEach((value, i) => {
      const run = runs?.find(r => r.workers === row.workers && r.repetition === i + 1);
      const fields = [
        demo ? "example" : "coordinator", run?.machine_id ?? "", run?.job_id ?? "",
        row.workers, i + 1, value, row.median_ms, row.speedup,
        reference, from, to, points, operators, tolerance, batch_size, total, total * 1000 / row.median_ms
      ];
      lines.push(fields.map(csvCell).join(","));
    });
  }
  return lines.join("\r\n") + "\r\n";
}

function prepareCsv(panel, input, rows, runs) {
  const button = panel.querySelector(".series-export");
  button.disabled = !rows.length;
  button.onclick = null;
  if (button.disabled) return;
  const csv = benchmarkCsv(input, rows, runs);
  const name = runs === undefined ? "EML-example.csv" : "EML-benchmarks.csv";
  button.onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
}
if (typeof module !== "undefined") module.exports = benchmarkCsv;
