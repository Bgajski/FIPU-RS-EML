"use strict";

// Keep numbers numeric. Treat imported identifiers as text even in spreadsheets.
function csvCell(value) {
  if (typeof value === "number") return String(value);
  let text = String(value ?? "").replace(/[\r\n\t]+/g, " ");
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function csvTable(header, rows) {
  const lines = rows.map(row => row.map(csvCell).join(","));
  return [header, ...lines].join("\r\n") + "\r\n";
}

function downloadCsv(name, contents) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", contents], {type: "text/csv;charset=utf-8"}));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

if (typeof module !== "undefined") module.exports = csvTable;
