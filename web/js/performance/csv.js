"use strict";

const benchmarkTable = typeof module === "undefined" ? csvTable : require("../services/csv.js");

function benchmarkCsv(input, exampleRows, runs) {
  const summarize = typeof module === "undefined" ? summarizeBenchmarks : require("../benchmarks.js");
  const estimate = typeof module === "undefined" ? estimateWork : require("../analysis/workload.js");
  const demo = runs === undefined;
  const rows = demo ? exampleRows : summarize(runs);
  if (rows.length !== 3) throw new Error("empty_series");
  const settings = demo ? input : runs[0].input;
  const {reference, from, to, points, operators, tolerance, batch_size} = settings;
  const total = estimate(operators, points, batch_size).at(-1).total;
  const header =
    "source,machine_id,job_id,workers,repetition,elapsed_ms,median_ms,speedup," +
    "reference,from,to,points,operators,tolerance,batch_size,candidates,throughput_per_s";
  const lines = [];
  for (const row of rows) {
    row.elapsed_ms.forEach((value, i) => {
      const run = runs?.find(r => r.workers === row.workers && r.repetition === i + 1);
      const fields = [
        demo ? "example" : "coordinator", run?.machine_id ?? "", run?.job_id ?? "",
        row.workers, i + 1, value, row.median_ms, row.speedup,
        reference, from, to, points, operators, tolerance, batch_size, total, total * 1000 / row.median_ms
      ];
      lines.push(fields);
    });
  }
  return benchmarkTable(header, lines);
}

function prepareCsv(panel, input, rows, runs) {
  const button = panel.querySelector(".series-export");
  button.disabled = !rows.length;
  button.onclick = null;
  if (button.disabled) return;
  const csv = benchmarkCsv(input, rows, runs);
  const name = runs === undefined ? "EML-example.csv" : "EML-benchmarks.csv";
  button.onclick = () => downloadCsv(name, csv);
}
if (typeof module !== "undefined") module.exports = benchmarkCsv;
