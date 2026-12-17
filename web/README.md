# EML search | Phase 4

A desktop interface for small EML searches and reproducible worker experiments. The simulation runs entirely in one browser tab, with no server, process pool or database. It cannot provide evidence of real speedup or durable storage.

## Run locally

Open `web/index.html` in a recent desktop browser. The styles, fonts and KaTeX files are local. Use **Simulacija radnika** for the coordinator experiment or **Lokalni izračun** for the earlier candidate-by-candidate view. The interface is in Croatian. The original lab in `tests/lab.html` and the [worker exercise](../tests/simulation/README.md) remain available offline.

Run `node --test` from the repository root with Node.js 24. The suite uses built-in modules. The web page itself does not require Node. If a static server is useful for development, run `py -m http.server 8000 --bind 127.0.0.1 --directory web` on Windows. The static server only serves files.

### A sample search

Keep `exp(x)`, bounds −1 and 1, five points, at most one E, tolerance 0.000001, two virtual workers and three candidates per batch. Choose **Pokreni pretragu**. Opening **Sustav** or **Rast izraza** leaves the job running. Expect six confirmed candidates in two batches and a single result, `E(x,1)`, with maximum absolute error zero.

The fixed references are `x`, `1`, `exp(x)`, `exp(exp(x))`, `ln(x)` and `x^2`. Values are selected from a map and input text is never executed. Use increasing finite bounds, 2–101 distinct evenly spaced points including the endpoints, 0–2 E operators and a positive finite tolerance. Both decimal separators are supported.

The generator uses ordered trees over x, 1 and E(a,b) = exp(a) − ln(b). Reject a candidate on the first invalid or non-finite value. Use the unrounded maximum absolute error and the strict comparison `maximum < tolerance`. Each accepted expression is labeled **Numeričko podudaranje na uzorkovanim točkama** (Numerical match on sampled points). Even zero sampled error cannot prove identity throughout the interval.

## Trace the work

1. **Loss.** Choose **Prvi korak**. The first claims are already visible. Choose **Zaustavi radnika 1** before submission and then **Završi**. Filter the log by B-001. Expect worker-1 on attempt 1, expiry at tick 3, worker-2 on attempt 2 at tick 6 and completion at tick 10.
2. **Replay.** Choose **Ponovi predaju**. The original B-002 request includes a match. Both counter rows must contain one match and two completed batches. Repeat with a fresh job without failure. Conflicting or stale submissions are rejected.
3. **Cancellation.** Start another job with **Prvi korak**, then choose **Otkaži**. Only already committed batches remain. Active leases are cancelled. A new search gets a new ID.
4. **Inspect.** Use **Preuzmi JSON** for the job snapshot, including the input, worker states, batches, ordered events and replay comparison if performed. Export before refreshing. The `simulated` field is true. The downloaded data is diagnostic, not benchmark data.

## Follow a batch in the architecture view

The **Arhitektura** tab starts with the planned HTTP links and the private SQLite connection. Once a simulated job starts, the diagram shows the latest simulation in this tab, including its job ID. A solid blue line connects each busy worker to the coordinator. The thicker line marks the selected batch. R1 and R2 stand for worker-1 and worker-2. The storage node now shows in-memory receipts. Changing settings for the next job leaves the existing job intact.

Use the default search above. Press **Prvi korak**, open **Arhitektura**, choose **Zaustavi radnika 1** immediately, and use **Korak** five times. At tick 6, B-001 is on its second attempt and worker-2 owns it. B-002 has already contributed the single match. Press **Završi** to finish at tick 10.

![Worker 2 takes B-001 on the second attempt](assets/architecture-recovery.png)

| Tick | Event | Confirmed batches | Matches |
| --- | --- | --- | --- |
| 1 | Each worker claims a separate batch. Worker 1 stops. | 0 | 0 |
| 3 | B-001 expires. Worker 2 is still busy. | 0 | 0 |
| 5 | Worker 2 submits B-002. | 1 | 1 |
| 6 | Worker 2 pulls B-001. | 1 | 1 |
| 10 | Worker 2 completes B-001. | 2 | 1 |

**Reproduciraj** plays the event log after completion or cancellation. Use the event selector, slider or previous and next buttons to inspect a prefix of the log. Several entries can share a tick. The paused reading view uses recorded assignments and completion counts. It cannot infer individual candidate checks between events. Moving through the log never submits work or changes the live job.

**Na kraj** returns to the latest state. For a completed job with a match, **Ponovi predaju** sends the original in-memory request again. In the example the coordinator recognizes B-002 as a duplicate. Compare the before and after rows on **Sustav** and the two zero deltas on **Arhitektura**. The two tick-10 events have different meanings. The first accepts B-001 and the second ignores a repeated submission for B-002. **Mjerenja** stays empty.

For cancellation, start another manual job, cancel it and inspect the last event. Already accepted batches retain their counts. In a separate run, set the operator limit to zero with the default reference to produce no matches. Neither case allows resubmission.

The exported simulation log includes the current expiry tick on a worker stop and the number of matches on each accepted completion. These two fields let playback reconstruct counter history. A refresh clears the browser state.

## Components and scope

```mermaid
flowchart TD
    Form["Search form"] --> Local["Phase 1 local client"]
    Form --> Sim["Simulation client and clock"]
    Panel["System view"] --> Sim
    Architecture["Architecture view"] --> Sim
    Architecture --> History["Read-only event playback"]
    Sim --> Driver["Virtual workers"]
    Driver -->|pull, renew, submit| Coordinator["In-memory coordinator"]
    Coordinator -->|batch and attempt| Driver
    Local --> Math["EML generator and evaluator"]
    Driver --> Math
    Coordinator --> Math
    Form -.-> API["Optional HTTP client"]
    API -.-> Live["Future FastAPI coordinator"]
    Workers["Future Python workers"] -.-> Live
    Live -.-> DB["SQLite"]
```

| Module | Responsibility |
| --- | --- |
| `js/search-input.js`, `js/local-engine.js` | Input validation, sample values, tree generation and evaluation |
| `js/simulation/coordinator.js` | Queue, leases, ownership checks and accepted records |
| `js/simulation/run.js` | Virtual workers, heartbeats, failure and exact replay |
| `js/services/simulation-client.js` | Job IDs, automatic clock, manual controls, snapshots and history |
| `js/simulation/panel.js`, `system.js` | Live counters, worker and batch tables, log filters and export |
| `js/architecture/map.js`, `view.js` | SVG layout, shared simulation subscription and controls |
| `js/architecture/trace.js`, `playback.js`, `storage.js` | Batch history, reconstruction by event and proof of unchanged counters |
| `js/search-form.js`, `js/analysis/` | Search results, tree, sample table, comparison and theoretical growth |
| `js/analysis/workload.js`, `space.js` | Full-pass work and memory bounds for the theory view |
| `js/performance/workers.js` | Independent worker trials and progress by simulated tick |
| `js/benchmarks.js`, `js/performance/` | Validated series, timing and speedup plots, modelling and CSV |

A tick represents one action per available worker. A worker renews the lease while checking candidates. The assignment expires after two ticks without renewal. Each accepted submission is identified by job, batch, worker and attempt. Confirmed counters are derived from accepted records only. Snapshot reads cause no progress. The two-tick lease, range of 1–3 workers and range of 1–22 candidates per batch are simulation choices.

## Later integration and evidence

The optional HTTP client in `js/services/http-client.js` already exposes `createJob(input)` and `getJob(id)`. The proposed same-origin requests are `POST /api/jobs` and `GET /api/jobs/{job_id}`. Status reads have bounded retries, and creating a job is never automatically retried. API names and the schema for operator actions remain open. The browser test controls must stay separate from production endpoints. For a concise example of path and body parameters see [Luka Blašković's FastAPI teaching notes](https://gist.github.com/lukablaskovic/417537f934051fe261cdd2f76212475e).

A real FastAPI coordinator must validate requests, generate and assign batches, aggregate findings and be the only component with SQLite access. Separate Python processes should pull work and submit results through HTTP/JSON using httpx and Docker Compose service names. Demonstrate a stopped worker and record actual reassignment. For a valid unfinished batch, store its matches and mark completion in one transaction. Replay the original matched request and compare the two SQLite counts before and after.

Keep **Mjerenja → Stvarna mjerenja** empty until real measurements are available. Measure three identical searches for each of 1, 2 and 3 workers on one machine without injected failures. Fix reference, bounds, points, tolerance, operator limit and batch size. Use the coordinator's monotonic clock immediately before generation through aggregation and final storage. Include assignment, transfer, waiting and computation. Show nine durations, medians and T1 / Tn including slowdowns. The test vectors in `tests/benchmarks.test.cjs` check arithmetic only. The planned 100,000–1,000,000 candidates at about 100 points remain a workload estimate.

## Performance study

All views work offline. The controls in **Rast izraza** change only the theoretical workload. **Mjerenja** separates the experiments into independent views.

| View | What to check | Unit |
| --- | --- | --- |
| Rast izraza → Vremenska složenost | Choose one operator and five points. Six candidates require up to 30 checks and 70 node visits. | Checks, visits |
| Rast izraza → Prostorna složenost | At k = 7, B = 500, q = 2, change the worker count from 1 to 3. The bound rises from 22,500 to 37,500. | Tree nodes |
| Mjerenja → Usporedba radnika | Keep batch size 3. Cases 01 and 02 finish in 10/5/5 and 38/20/15 ticks respectively for 1/2/3 workers. | Simulation ticks |
| Mjerenja → Računski primjer | Inspect nine fictional values, medians of 10/5/21 seconds and speedup of 1/2/0.476. Adjust the serial fraction and export the example. | Example only |
| Mjerenja → Stvarna mjerenja | Starts empty. Only import a comparable nine-run series from a future coordinator. | Milliseconds in the table, seconds on the plot |

### Work and space

There are C(j) ordered full binary tree shapes and j + 1 leaves for exactly j operators. Each leaf can be x or 1. The count A(j) = C(j) · 2^(j+1) includes every syntax tree before simplification. N(k) sums A(j) from 0 to k. The growth chart uses this recurrence without building the trees. The model accepts k from 0 to 10, while desktop evaluation still stops at k = 2.

For m sample points a full pass without retries checks m · N(k) pairs and visits m · Σ (2j + 1) A(j) nodes. Assuming constant work per node, the evaluation cost is O(m · N(k) · (2k + 1)). Invalid values can end an evaluation early. No time estimate follows directly from this count.

For separate trees, retaining every tree costs O(N(k) · (2k + 1)) nodes. A streaming generator with q ready batches, n active workers and B candidates per batch keeps at most min(N(k), (q + n)B) · (2k + 1) tree nodes in those batches. This excludes copies, the generator, job metadata, findings and process overhead. Each worker also needs samples and a recursion stack of depth at most k + 1. The current simulator generates all trees up front. Actual peak memory requires separate measurement.

### Reading the plots

The simulator uses independent, local instances of the existing worker model. The step plot divides candidates in distinct completed batches by all candidates. For case 02 with B = 3, the distribution across three workers is 3 + 3 + 2. Short final batches contribute only their own size. Changing these examples leaves the active search untouched.

The time plot shows three runs per worker count in repetition order and a median line. The speedup plot compares T1/Tn with a baseline at 1, an ideal line n and Amdahl's model 1 / (s + (1 − s) / n). The slider changes the hypothetical serial fraction s only. The default 20% is an illustration. A ratio below one is a slowdown. Compare T3 directly with T2 to assess a third worker. Throughput divides the theoretical candidate count by the median in seconds for a complete search. Inspect all observations for scatter before interpreting small differences.

### Proposed local JSON adapter

Use **Učitaj JSON koordinatora** to read one UTF-8 JSON array up to 1 MiB. No server request is made. Each of the nine objects must have the following fields.

| Field | Rule |
| --- | --- |
| `source`, `status` | `"coordinator"` and `"completed"` |
| `simulated`, `failure_injected` | Both boolean `false` |
| `machine_id` | Same nonempty string in all runs |
| `job_id` | If supplied, include a unique nonempty string on every run |
| `workers`, `repetition` | Each combination of 1, 2 and 3 exactly once |
| `elapsed_ms` | Positive finite number, at least one nanosecond expressed in ms |
| `input` | Object with identical `reference`, `from`, `to`, `points`, `operators`, `tolerance` and `batch_size` |

The adapter accepts 0–10 operators, 2–10,001 equally spaced points and a positive integer batch size. It uses the same reference list and numeric checks as the form. These are current viewer limits. The format is a proposal for a future file exchange. A local file cannot prove its own origin, measurement boundaries or equal findings. Verify the input, job IDs, code revision, logs and results separately. The browser does not persist the file. A rejected import clears the plot and disables export. Use **Očisti prikaz** to return to the empty state.

### Export and testing

**Izvezi primjer u CSV** writes `EML-example.csv` with `source=example` in each record. **Izvezi CSV** is available only after successful import and writes `EML-benchmarks.csv` with `source=coordinator`. Files contain a header and nine rows ordered by workers then repetition, UTF-8 with BOM, comma delimiter, decimal point and CRLF. Each row retains the original duration, the group median and unrounded speedup, search conditions, theoretical count and throughput. Identifier fields are quoted and protected against formula interpretation. The serial slider and simulator ticks never enter the export.

Run `node --test`. In the browser, try to import a simulation export from **Sustav** and confirm rejection. Then open the example, export it and verify nine example rows. Reloading the page must leave the real measurement table empty. No coordinator durations have been collected in this phase.
