# EML search | Phase 5.6

A desktop interface for small EML searches and reproducible worker experiments. The simulation runs entirely in one browser tab, with no server, process pool or database. It cannot provide evidence of real speedup or durable storage.

## Run locally

Open `web/index.html` in a recent desktop browser. The styles, fonts and KaTeX files are local. Use **Simulacija radnika** for the coordinator experiment or **Lokalni izračun** for the earlier candidate-by-candidate view. Choose **HR** for Croatian or **EN** for English. The walkthrough below uses Croatian button names. The original lab in `tests/lab.html` and the [worker exercise](../tests/simulation/README.md) remain available offline.

Run `node --test` from the repository root with Node.js 24. The suite uses built-in modules. The web page itself does not require Node. If a static server is useful for development, run `py -m http.server 8000 --bind 127.0.0.1 --directory web` on Windows. The static server only serves files.

## Planning and execution

The workload figures next to the function describe the current search. Expand **Plan a larger search** to explore a separate set of numbers. Changing that panel or the charts never starts a job, clears a result or replaces the input on the left. **Show on chart** copies the current workload. **Workload chart** and **Memory model** copy the planner's values, including custom sample counts and batch sizes.

| Context | Scope | Meaning |
| --- | --- | --- |
| Local search and simulation | 0–2 operators, 2–101 points | At most 22 expressions. The form may raise the minimum if a lower setting cannot reach a known match. |
| Simulation | 1–10 virtual workers, 1–22 candidates per batch | One active simulation. A worker count above the number of batches is allowed to demonstrate idle capacity. |
| Planner and growth chart | 0–10 operators, 2–101 points, 1–1,000 per batch | Arithmetic only. Seven operators is the reference trial. Eight is a larger trial. Nine and ten exceed the proposed budget. |
| Server | Explicit connection only | A future coordinator must publish and enforce the supported limits. The number of running worker processes belongs to the deployment. |
| Benchmark import | Separate file validation | Only a verified coordinator run can support a performance claim. |

The browser uses [search-limits.js](js/search-limits.js) to keep these policies separate. With 101 points and 500 candidates per batch, seven operators give 129,958 candidates, 260 batches and at most 13,125,758 checks in one pass. Eight give 862,118 candidates, 1,725 batches and at most 87,073,918 checks. The extra 732,160 trees explain the warning. A domain error can stop work early. A retry can repeat work. A node bound is independent of the actual number of bytes occupied by a process.

### Worker and batch selection

The simulator charges one tick per candidate plus two per batch. **Automatic worker count** keeps the fewest workers among the fastest trials at the selected batch size. **Automatic batch size** can keep a manually selected worker count. **Optimize both settings** compares all useful batch sizes and worker counts, breaking ties by fewer workers, then fewer batches, then smaller batch size. These rules select simulation steps only. Network cost, hardware and data-dependent evaluation time require real measurements.

- Load case 02 with the published settings. Expect eight workers and eight batches of up to three candidates, finishing in five ticks without a failure.
- Pin one worker, then check **Automatic batch size**. Expect one batch of 22 and 24 ticks. Restore **Optimize both settings** to get eight workers again.
- Load case 05. The example restores two workers and batch size three, so the two failure and replay demonstrations have stable batch IDs.
- Enter 17 points, batch size 127, nine workers and eight operators in the planner. Open **Memory model**. With two queued batches, the node bound is 23,749. **Back to search** preserves the original settings.

### Backend handoff

The offline startup makes no requests. The optional adapter supports `await createHttpClient.connect("/api")`. This issues one GET to `/api/limits` and expects a JSON object with integer maxima for `operators`, `points` and `batch_size`. Missing or invalid values reject the connection. Bind controls only after a successful response. Keep offline mode independently selectable. Connecting a live worker list, a server batch-size field, cancellation, event history and the job views belongs to the integration step.

To verify the first job, submit `exp(x)` on [−1, 1] at five points with tolerance 0.000001, one operator and batch size three. Expect the same two batches and single numerical match as the offline case. Repeat the failure, replay and measurement checks below on the actual processes. Preserve raw evidence separately from simulated CSV files.

Run `node --test` from the repository root. The tests compare the planner with all 660 small scheduling combinations and exercise the limits adapter with an injected transport. Use the controls above for a browser check.

### Interface language

Choose **HR** or **EN** in the header of any tab. Croatian is the default. The browser remembers the choice under `eml.language` if local storage is available. If storage is blocked, the switch still works until the page closes or reloads. Reloading clears in-memory jobs and imported measurements. Switching languages keeps them.

For a quick check, choose example **05** and press **Prvi korak**. The simulation pauses after the first assignments. Select **EN**. The same job and batch B-001 should still appear at step 1. Press **Stop worker 1** and **Finish**, then select **HR**. The job should show six confirmed candidates, two completed batches and one match. On **Arhitektura**, check that B-001 moved from worker 1 to worker 2. Repeat a submission and confirm that both counts stay unchanged.

The interface displays `0,000001` in Croatian and `0.000001` in English. The form accepts both. Function syntax, numerical comparisons, IDs and exported JSON and CSV records remain the same. In the diagram, R1 and W1 both refer to `worker-1`.

Add a Croatian and English string under one English key in [messages.js](js/i18n/messages.js). For example, `data-i18n="run"` identifies the static search button. For a changing label, `ui.bind(label, () => ui.t("numericalMatch"))` updates its text on a language change. A chart can subscribe with `ui.onChange` and redraw from the last snapshot. Keep job creation, timers and storage separate from these callbacks.

Run `node --test tests/language.test.cjs` to check translations, decimal precision, example titles, reassignment and export consistency. The independent lab and worker exercise in `tests/` keep their original Croatian interface.

### A sample search

Keep `exp(x)`, bounds −1 and 1, five points, at most one E, tolerance 0.000001, two virtual workers and three candidates per batch. Choose **Pokreni pretragu**. Opening **Sustav** or **Rast izraza** leaves the job running. Expect six confirmed candidates in two batches and a single result, `E(x,1)`, with maximum absolute error zero.

Use increasing finite bounds, 2–101 distinct evenly spaced points including the endpoints, 0–2 E operators and a positive finite tolerance. Both decimal separators are supported.

The generator uses ordered trees over x, 1 and E(a,b) = exp(a) − ln(b). Reject a candidate on the first invalid or non-finite value. Use the unrounded maximum absolute error and the strict comparison `maximum < tolerance`. Each accepted expression is labeled **Numeričko podudaranje na uzorkovanim točkama** (Numerical match on sampled points). Even zero sampled error cannot prove identity throughout the interval.

## Reference catalog

Select a category and a function. Picking a new function applies its interval, sample count, operator limit and tolerance. Adjust any of these fields directly. Outside a guided example, **Učitaj preporučene postavke** restores those five fields. **Vrati postavke** resets the form and the simulator to the initial example with two workers and batch size three.

Use **Ručni unos** to type an exact entry. The form trims surrounding whitespace and loads the preset when it recognizes a different supported entry. All names are case-sensitive. Only the following 23 strings are supported. For example, enter `2x` as shown. Internal spaces, alternate spellings and arbitrary expressions are rejected. The input never runs as code.

| Category | Accepted reference strings |
| --- | --- |
| Basic | `x`, `-x`, `2x`, `x+1` |
| Powers, roots and reciprocals | `x^2`, `x^3`, `sqrt(x)`, `1/x` |
| Exponential | `exp(x)`, `exp(-x)`, `exp(exp(x))` |
| Logarithmic | `ln(x)`, `ln(1+x)` |
| Trigonometric, in radians | `sin(x)`, `cos(x)`, `tan(x)` |
| Composite | `exp(x)-ln(x)`, `e-ln(x)`, `exp(x^2)` |
| Constants | `0`, `1`, `e`, `pi` |

These choices define the target values only. Candidate trees still use exactly the two leaves and the single EML operator. Some presets have no matching candidate at the selected depth. The trigonometric and `ln(1+x)` examples use small intervals and looser tolerances to illustrate approximate matches.

Every sample must produce a finite value. The logarithm needs a positive argument, the square root needs a nonnegative argument and the reciprocal excludes zero. The tangent check rejects samples with `abs(cos(x)) <= 1e-12` as a numerical safeguard near its poles. The interactive form also checks the interval for poles of the reciprocal and tangent.

### Form limits and explanations

The number controls show their current ranges. The minus and plus buttons stop at the ends. Typing outside a range keeps the entry visible, marks the field in red and disables both start buttons. Pressing Enter uses the same validation. **Postavi na …** fixes a count without replacing the other fields. Empty and fractional counts must be corrected. Points range from 2 to 101 because the sample includes the two distinct endpoints and the desktop client caps the workload.

For local and simulated searches the form checks at most 22 trees on at most 101 points. It reuses the candidate evaluator and the strict, unrounded error test. If a candidate can pass, the smallest number of E nodes among those candidates sets the lower bound on the operator limit. This bound depends on the interval, points and tolerance. It describes this finite search only. It says nothing about the algebraic complexity of a function on its full domain.

| Try this | Expected behavior |
| --- | --- |
| Pick `exp(exp(x))` with its preset and type 1 in the operator field. | Both start buttons are disabled. The best maximum absolute error with at most one E is about 12.436. Choose **Postavi na 2** to continue. |
| Pick `exp(x)` or `x` with its preset. | The lower bound becomes 1 or 0 respectively. A higher valid limit is preserved during edits. |
| Type 1 point, then finish typing 10. | One point is rejected. Ten points are accepted without silently changing the draft. |
| Try `1/x` on [−1, 1] with two points. | The form blocks the pole at zero even though neither endpoint is zero. It also checks for poles between samples of `tan(x)`. |
| Compare cases 03 and 06. | Two endpoints can hide an error. The third point reveals an error of 0.25 for `x`. Both examples remain available. |

Amber notes flag a two-point sample, a tolerance that accepts every candidate with finite error, or a search with no match anywhere in the supported range. Such cases can teach why expressions are accepted or rejected. If no candidate passes at any level, there is no useful minimum to enforce and the full 0–2 range remains available.

The form check creates no job, submits no batches and records no measurements. The optional HTTP client and larger search spaces skip candidate enumeration in the browser. The coordinator must validate requests independently. Benchmark imports and the lower-level evaluator retain their sample-based rules.

### Guided examples

Select a case under **Demonstracijski primjeri** to see its recommended settings. The blue strip shows the function, interval, point count, E limit, tolerance, worker count and batch size. **Učitaj primjer** loads the original mathematical inputs and batch size, including the deliberate errors in 08–10. The frontend calculates a worker count for each preset. **Usporedi radnike** compares the recommended version without changing the open search or creating a job in its history. Loading or correcting an example never starts a job. The previous job remains available in the system view. Both the form and example controls stay locked while a search runs.

The preset belongs to the example. For instance, 03 and 06 both use `x^2` but compare different sample counts. After changing a parameter or a worker setting, choose **Vrati preporuku** to restore the values in the strip. **Vrati primjer** restores the original exercise, including any deliberate error. To leave an example, choose the empty option, change the function or run mode, or reset the form. Changing the language keeps the current settings.

Run `node --test tests/scenario-presets.test.cjs` to verify the presets. The original lab fixtures keep their numbering and values. The last example opens a chart only.

| Case | Check |
| --- | --- |
| 01, 02 | Run the simple and nested exponential. Expect `E(x,1)` among six candidates and `E(E(x,1),1)` among 22. |
| 03, 06 | Change from two to three points on [0, 1]. The candidate `x` matches `x^2` at both endpoints. It misses the midpoint by 0.25. |
| 04, 07 | The maximum error of `x` is 1. It fails at tolerance 1 and passes at 1.00001. |
| 05, 12, 13 | Use **Prvi korak** and follow the instructions below for loss, replay and cancellation. |
| 08 | Both bounds start at 1. Set **Do** to 2. The five points become 1, 1.25, 1.5, 1.75 and 2. Expect one match, `E(x,1)`. |
| 09 | Set **Od** to 0.5. All five arguments of `ln(x)` are positive. The search finishes with no matches at this limit. |
| 10 | Reduce **Do** from 710 to 709.5. Both exponential values are finite. Floating-point rounding hides the subtraction of `ln(x)` at this scale, so both `E(x,x)` and `E(x,1)` pass on these two points. |
| 11, 14 | Candidate overflow still allows `x` to match in 11. In 14, the completed search has no matches. |
| 15 | **Otvori graf** shows a full-pass estimate at seven operators, 101 points and batch size 500. The 129,958 candidates give 13,125,758 possible checks. No job starts and no timing is recorded. |

For a separate manual check, choose **Složene** and `e-ln(x)`. The preset uses five points between 0.5 and 2. Run the search and inspect `E(1,x)`. Its maximum error on this sample is zero. Change the lower bound to 0 and verify that the feedback identifies the first invalid point.

### Catalog maintenance and the future coordinator

[references.json](data/references.json) is the source for stable IDs, exact syntax, categories, display formulas, domain keys and recommended settings. Browser and Node evaluations select a trusted implementation in [search-input.js](js/search-input.js). A future coordinator can read this JSON and map the syntax to its own trusted implementations by ID. It must validate all request parameters and recompute the samples. The request keeps the existing `reference` string and numeric parameters. The client never sends executable expressions.

After changes to the JSON or lab fixtures, run `node scripts/build-catalog.cjs` from the repository root and include the regenerated `web/js/catalog/data.js` in the same commit. This offline copy lets the HTML open directly from disk. It contains case inputs and the original lab settings without stored search results. The frontend derives the recommended pool separately to preserve the original lab fixtures. Run `node --test` to check synchronization, syntax, domains, overflow and parity across local and simulated execution.

## Choose the simulated pool

The [project specification](../docs/FIPU-EML-CRO.pdf) describes an expandable worker pool, a failure experiment with two workers and a nine-run series with 1, 2 and 3 workers. Ten is the upper limit chosen for this browser exercise. The real coordinator must report its actual capacity.

In **Sustav → Sljedeći posao**, choose a batch size from 1 to 22. **Automatski broj radnika** starts enabled. It updates the worker count when you change the reference, operator limit or batch size. Selecting a count from 1 to 10 turns automatic selection off. This manual choice persists through parameter edits. Check the box again or choose **Primijeni preporučeni broj radnika** in Search to resume automatic selection. Loading a new example, applying a preset or resetting the controls also restores automatic selection. A running job locks the pool.

### How recommendations work

At a fixed batch size, minimize the completion tick of a failure-free simulation. Among ties, choose the fewest workers. The planner counts the candidates and gives each batch to the first available worker. A batch of size s costs s + 2 ticks, including one claim and one submission. The last batch may be shorter. The preview only updates counters and creates no job. Every candidate consumes one simulation tick regardless of sample count, tree depth or early rejection. Real duration and the best process count on a given machine require separate measurements.

| Guided examples | Candidates | Batch size | Batches | Recommended workers | Steps to completion |
| --- | ---: | ---: | ---: | ---: | ---: |
| 03, 04, 06, 07 | 2 | 2 | 1 | 1 | 4 |
| 01, 05, 08–12 | 6 | 3 | 2 | 2 | 5 |
| 02, 13, 14 | 22 | 3 | 8 | 8 | 5 |

The comparison uses corrected inputs in 08–10. The search form still blocks their original invalid inputs. The table assumes no injected loss in 05, no replay in 12 and no cancellation in 13. Case 15 is a chart-only workload estimate. It never schedules a job.

With batch size 3, the 23 reference presets fall into three groups. The two references at zero operators use one worker, four references at one operator use two, and the remaining 17 references at two operators use eight. Changing the batch size updates this calculation.

For example, case 02 with batch size 3 produces seven batches of three candidates and one batch of one. Eight workers can start all batches at once and finish in five ticks. Workers nine and ten would be idle. With batch size 1, all ten can claim work, yet eight, nine and ten workers all take nine ticks. Each must wait for the third round of work. The planner therefore recommends eight in both cases.

Use **Usporedi radnike** under any runnable example to open **Mjerenja → Usporedba radnika**. The comparison runs ten isolated simulations and highlights the first minimum in green. Click a worker count in the table to compare its progress with the one-worker baseline. Changing the case restores its own batch size. The comparison never populates the real timing series.

Run `node --test tests/worker-plan.test.cjs tests/worker-comparison.test.cjs tests/catalog.test.cjs` to compare estimates with all 660 operator, batch size and worker count combinations, check all 14 runnable examples and verify the 23 reference presets.

**Arhitektura** always shows ten places. Dark green means busy, light green means selected or idle, red means stopped and grey means outside this job. The online count includes busy workers. A blue link identifies the batch in progress. Only workers in this job appear in the simulation data.

With five workers, one operator and batch size three, the six candidates form two batches. Two workers claim work, three remain idle and five slots stay grey. For ten simultaneous claims, select two operators and batch size one. This produces 22 batches. The worker comparison and the space estimate accept up to ten workers. The measured series stays fixed at 1, 2 and 3 workers.

## Trace the work

1. **Loss.** Choose **Prvi korak**. The first claims are already visible. Choose **Zaustavi radnika 1** before submission and then **Završi**. Filter the log by B-001. Expect worker-1 on attempt 1, expiry at tick 3, worker-2 on attempt 2 at tick 6 and completion at tick 10.
2. **Replay.** Choose **Ponovi predaju**. The original B-002 request includes a match. Both counter rows must contain one match and two completed batches. Repeat with a fresh job without failure. Conflicting or stale submissions are rejected.
3. **Cancellation.** Start another job with **Prvi korak**, then choose **Otkaži**. Only already committed batches remain. Active leases are cancelled. A new search gets a new ID.
4. **Inspect.** Use **Preuzmi JSON** for the job snapshot, including the input, worker states, batches, ordered events and replay comparison if performed. Export before refreshing. The `simulated` field is true. This snapshot documents a browser simulation.

### Export the tab history

| Control in **Sustav** | Download | Use |
| --- | --- | --- |
| **Izvezi sve poslove u CSV** | `EML-jobs.csv` | Compare the inputs, state and confirmed counts of all jobs, newest first. |
| **Dnevnik CSV** | `EML-S-001-events.csv` for job S-001 | Follow each event, worker, batch, attempt and expiry in order. |
| **Preuzmi JSON** | Single job snapshot | Inspect nested worker and batch states, results and any replay proof. |

Both CSV files contain UTF-8 with a BOM, comma delimiters, decimal points and `source=simulation`. If a spreadsheet places everything in one column, import the file with a comma separator. The event file uses `sequence` to order events that share a tick. For a return, `previous_batch_id` refers to the lost assignment and `batch_id` stays empty. The `automatic` field records the return policy for the stop and return events. A tick records order. Only the real coordinator can provide measured durations.

Run `node --test tests/worker-pool.test.cjs tests/architecture.test.cjs` from the project root for the recovery, layout and CSV checks.

## Follow a batch in the architecture view

The **Arhitektura** tab starts with the planned HTTP links and the private SQLite connection. Once a simulated job starts, the diagram shows the latest simulation in this tab, including its job ID. A solid blue line connects each busy worker to the coordinator. The thicker line marks the selected batch. R1 and R2 stand for worker-1 and worker-2. The storage node now shows in-memory receipts. Changing settings for the next job leaves the existing job intact.

Load **05 · Ispad radnika** and press **Prvi korak**. In **Arhitektura** or **Sustav**, choose a worker holding a batch. At least one other worker must stay online. Stopping a worker pauses the simulation. The return policy is captured at the moment of failure.

1. For manual return, leave **Automatski povratak** unchecked. Press **Zaustavi radnika 1** and advance **Korak** five times. At tick 6, worker 2 takes B-001 on attempt 2. Press **Vrati radnika** while the job is running. Worker 1 turns green and can request new work. B-001 stays with worker 2. Press **Završi** to finish at tick 10. Choosing **Završi** before a manual return completes the job with worker 1 still offline.
2. Repeat the test with **Automatski povratak** checked before stopping worker 1. The coordinator records reassignment first and return second at tick 6. After completion, inspect these two events separately in playback. Both policies give the same one match and two committed batches.

Waiting for reassignment before return is a teaching choice. It keeps both worker IDs visible in the recovery example. Returning to the pool never renews the expired assignment. A worker can pull another available batch on the next tick.

![Worker 2 takes B-001 on the second attempt](assets/architecture-recovery.png)

| Tick | Event | Confirmed batches | Matches |
| --- | --- | --- | --- |
| 1 | Each worker claims a separate batch. Worker 1 stops. | 0 | 0 |
| 3 | B-001 expires. Worker 2 is still busy. | 0 | 0 |
| 5 | Worker 2 submits B-002. | 1 | 1 |
| 6 | Worker 2 pulls B-001. | 1 | 1 |
| 6 | Worker 1 returns after reassignment if requested. | 1 | 1 |
| 10 | Worker 2 completes B-001. | 2 | 1 |

**Reproduciraj** plays the event log after completion or cancellation. Use the event selector, slider or previous and next buttons to inspect a prefix of the log. Several entries can share a tick. The paused reading view uses recorded assignments and completion counts. It cannot infer individual candidate checks between events. Moving through the log never submits work or changes the live job.

**Na kraj** returns to the latest state. For a completed job with a match, **Ponovi predaju** sends the original in-memory request again. In the example the coordinator recognizes B-002 as a duplicate. Compare the before and after rows on **Sustav** and the two zero deltas on **Arhitektura**. The two tick-10 events have different meanings. The first accepts B-001 and the second ignores a repeated submission for B-002. **Mjerenja** stays empty.

For cancellation, start another manual job, cancel it and inspect the last event. Already accepted batches retain their counts. In a separate run, load case 14 and complete the search without matches. Neither case allows resubmission.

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
| `data/references.json`, `js/catalog/` | Supported targets, offline data, editable presets and guided examples |
| `js/search-rules.js`, `js/search-guidance.js` | Interval checks, dynamic count limits, explanations and targeted corrections |
| `js/search-input.js`, `js/local-engine.js` | Input validation, sample values, tree generation and evaluation |
| `js/simulation/coordinator.js` | Queue, leases, ownership checks and accepted records |
| `js/simulation/run.js` | Virtual workers, heartbeats, failure and exact replay |
| `js/services/simulation-client.js` | Job IDs, automatic clock, manual controls, snapshots and history |
| `js/simulation/panel.js`, `system.js` | Live counters, worker and batch tables, log filters and export |
| `js/search-limits.js` | Define offline, planning, chart and data import policies |
| `js/analysis/search-plan.js`, `planner.js` | Estimate work and link the two independent inputs to the charts |
| `js/simulation/worker-plan.js`, `batch-plan.js`, `pool-settings.js` | Predict the completion tick and select workers and batch size |
| `js/simulation/worker-controls.js` | Shared failure and return controls in both views |
| `js/simulation/exports.js`, `js/services/csv.js` | Job summaries, ordered event logs and common CSV formatting |
| `js/architecture/map.js`, `view.js` | SVG layout, shared simulation subscription and controls |
| `js/architecture/trace.js`, `playback.js`, `storage.js` | Batch history, reconstruction by event and proof of unchanged counters |
| `js/search-form.js`, `js/analysis/` | Search results, tree, sample table, comparison and theoretical growth |
| `js/analysis/workload.js`, `space.js` | Full-pass work and memory bounds for the theory view |
| `js/performance/workers.js` | Independent worker trials and progress by simulated tick |
| `js/benchmarks.js`, `js/performance/` | Validated series, timing and speedup plots, modelling and CSV |

A tick represents one action per available worker. A worker renews the lease while checking candidates. The assignment expires after two ticks without renewal. Each accepted submission is identified by job, batch, worker and attempt. Confirmed counters are derived from accepted records only. Snapshot reads cause no progress. The two-tick lease, range of 1–10 workers and range of 1–22 candidates per batch are simulation choices.

## Later integration and evidence

The optional HTTP client in `js/services/http-client.js` already exposes `createJob(input)` and `getJob(id)`. The proposed same-origin requests are `POST /api/jobs` and `GET /api/jobs/{job_id}`. Status reads have bounded retries, and creating a job is never automatically retried. API names and the schema for operator actions remain open. The browser test controls must stay separate from production endpoints. For a concise example of path and body parameters see [Luka Blašković's FastAPI teaching notes](https://gist.github.com/lukablaskovic/417537f934051fe261cdd2f76212475e).

A real FastAPI coordinator must validate requests, generate and assign batches, aggregate findings and be the only component with SQLite access. Separate Python processes should pull work and submit results through HTTP/JSON using httpx and Docker Compose service names. Demonstrate a stopped worker and record actual reassignment. For a valid unfinished batch, store its matches and mark completion in one transaction. Replay the original matched request and compare the two SQLite counts before and after.

Keep **Mjerenja → Stvarna mjerenja** empty until real measurements are available. Measure three identical searches for each of 1, 2 and 3 workers on one machine without injected failures. Fix reference, bounds, points, tolerance, operator limit and batch size. Use the coordinator's monotonic clock immediately before generation through aggregation and final storage. Include assignment, transfer, waiting and computation. Show nine durations, medians and T1 / Tn including slowdowns. The test vectors in `tests/benchmarks.test.cjs` check arithmetic only. The planned 100,000–1,000,000 candidates at about 100 points remain a workload estimate.

## Performance study

All views work offline. The controls in **Rast izraza** change only the theoretical workload. **Mjerenja** separates the experiments into independent views.

| View | What to check | Unit |
| --- | --- | --- |
| Rast izraza → Vremenska složenost | Choose one operator and five points. Six candidates require up to 30 checks and 70 node visits. | Checks, visits |
| Rast izraza → Prostorna složenost | At k = 7, B = 500 and q = 2, try 1, 3 and 10 workers. Expect bounds of 22,500, 37,500 and 90,000. | Tree nodes |
| Mjerenja → Usporedba radnika | Keep batch size 3. Case 02 takes 38, 20, 15, 10, 10, 10, 8, 5, 5 and 5 ticks with 1 to 10 workers. | Simulation ticks |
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
