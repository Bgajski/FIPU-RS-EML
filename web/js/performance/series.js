"use strict";

// The arithmetic example has its own table. It never pretends to be a coordinator job.
function setupBenchmarkSeries() {
  const demo = document.getElementById("study-demo");
  const input = {reference: "exp(x)", from: -1, to: 1, operators: 7,
    points: 101, batch_size: 500, tolerance: 1e-6};
  const rows = benchmarkRows([[10000, 8000, 12000], [4000, 6000, 5000], [25000, 21000, 20000]]);
  showTimes(demo, rows, input);
  prepareCsv(demo, input, rows);
  ui.onChange(() => {
    showTimes(demo, rows, input);
    refreshMeasurements?.();
  });

  const picker = document.getElementById("series-file");
  const reset = document.getElementById("series-clear");
  let revision = 0;
  document.getElementById("series-open").onclick = () => picker.click();
  reset.onclick = () => {
    revision++;
    picker.value = "";
    mountBenchmarks();
  };
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    const current = ++revision;
    picker.value = "";
    mountBenchmarks();
    let data;
    try {
      if (file.size > 1024 * 1024) throw new Error("series_too_large");
      data = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
      if (!Array.isArray(data) || data.length !== 9) data = null;
    } catch {
      data = null;
    }
    if (current === revision) mountBenchmarks(data);
  };
}
