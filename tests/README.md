# Frontend tests and exercises

Run all automated checks from the project root with Node.js 24. The suite uses built-in modules and needs no package installation.

```sh
node --test
```

For a smaller check, pass one or more files, for example `node --test tests/search-rules.test.cjs tests/job-status.test.cjs`. All test files use the suffix `.test.cjs`.

| Area | Test files |
| --- | --- |
| Search, validation and the client contract | `phase1`, `search-rules`, `search-limits`, `job-status` |
| Catalog, guided scenarios and translations | `catalog`, `scenario-presets`, `language` |
| Candidate analysis and workload estimates | `analysis`, `workload`, `search-plan` |
| Scheduling, failure and replay | `batch-plan`, `worker-plan`, `worker-pool`, `simulation`, `simulation-client` |
| Architecture and history | `architecture`, `architecture-playback` |
| Performance and export | `worker-comparison`, `benchmarks`, `duration`, `speedup`, `benchmark-csv` |
| Offline files and interactions between modules | `phase2-pages`, `frontend-handoff` |

For a browser check, open [the main application](../web/index.html), the [search lab](lab.html) or the [worker exercise](simulation.html) directly from disk. The [worker walkthrough](simulation/README.md) covers expiry, replay and cancellation. The instructions below cover the original search lab.

## EML Search Lab

The standalone lab is a desktop teaching tool separate from the application in `web/`. The lab includes 13 scenarios. Start with case 01. The other cases are available for later checks. The user interface is in Croatian. Source identifiers, internal state values and technical documentation are in English.

### Run the first case

1. Open `tests/lab.html` in a desktop browser. It works offline without a server or build step.
2. Select **01 · Pretraga za exp(x)**. Choose **Korak** to advance one step at a time or **Završi** to finish immediately.
3. Expect **Provjera uspjela**, six candidates in two completed batches and one match, `E(x,1)`. The largest absolute error is 0.
4. Select `E(x,1)` and the row for 0. The leaves are 0 and 1. The root gives exp(0) − ln(1) = 1. Compare it with the reference value of 1.
5. Select `E(1,x)` at −1. The right input makes the logarithm undefined. One invalid point rejects the candidate.

The first input uses `exp(x)` on [−1, 1] at −1, −0.5, 0, 0.5 and 1. It permits at most one E operator with a tolerance of 0.000001. There are two virtual workers and three candidates per batch. Only completed batches contribute to the counters.

| Batch | Candidates in generation order | Outcome in the same order |
| --- | --- | --- |
| B-001 | `x`, `1`, `E(x,x)` | Outside tolerance, outside tolerance, undefined |
| B-002 | `E(x,1)`, `E(1,x)`, `E(1,1)` | Match, undefined, outside tolerance |

The two leaves and four ordered pairs give six candidates. Because ln(1) = 0, the expression E(x,1) equals exp(x). Its maximum sample error is strictly smaller than the tolerance. The Croatian label **Numeričko podudaranje na uzorkovanim točkama** means “Numerical match on sampled points”. Even zero sampled error cannot prove identity over the interval.

### Compare the lab with the application

| Phase | Test first | Interface after review |
| --- | --- | --- |
| 1 | Verify the small search and its expected values. | Open `web/index.html`. Run the same input with the local client and compare the candidates, batches, matches and errors. |
| 2 | Rehearse expiry, reassignment, replay and cancellation in the browser model. | Connect the final desktop views to the verified simulated states. Keep simulated data clearly labeled. |

Open `web/index.html`, choose **HR** and select **Lokalni izračun**. Select **Pokreni pretragu**. Compare the result with case 01 in the lab. Change the point count to 10 and verify that the previous result clears and 10 sample positions appear. Visit **Sustav**, return and select **Vrati postavke**. All six defaults return.

### Automated checks

From the repository root with a current version of Node.js, run the following command. No packages need to be installed.

```sh
node --test tests/phase1.test.cjs tests/analysis.test.cjs
```

The checks read the JSON independently of the HTML. They cover the embedded data, ten search inputs, local validation and the proposed two HTTP calls using an injected test double. The analysis tests cover candidate order, tree evaluation, sample values and the links between the page and its analysis scripts. Check the synchronized table and tree separately in the browser. The three worker scenarios still run in the lab. Real coordinator and browser layout tests are separate.

### Worker count exercise

For case 01, set **Radnici** to 3, leave the batch size at 3 and select **Korak**. The first two workers claim the two available batches. The third stays idle. Finish and choose case 01 again. With three workers and a batch size of 2 all three get work. Both searches should end with the same single match. This exercise changes batch size, so it cannot be used for a controlled speedup comparison.

### Other available examples

Editing a setting clears the previous run. Choose a preset again to restore automatic checking. The decimal fields accept either a comma or a period.

| Case | Action | What to check |
| --- | --- | --- |
| 02 | Završi | 22 candidates, eight batches and a single nested match, `E(E(x,1),1)`. |
| 03 and 06 | Finish each run and inspect `x`. | At 0 and 1, `x` matches `x^2`. At 0.5 the error is 0.25, so the three-point run has no match. |
| 04 and 07 | Finish both searches for `1`. | The error of `x` is 1. It fails at tolerance 1 and passes at 1.00001. |
| 08, 09 and 10 | Select each case. | Equal bounds, ln(−1) and overflow of exp(710) block the run. **Neispravne postavke** is correct. |
| 11 | Završi | The reference `x` stays finite on [709, 710]. Two candidates overflow at 710 and are rejected. Only `x` matches. |
| 05 | Korak → Zaustavi radnika 1 → Završi | For B-001, worker-1 stops after pickup, the assignment expires and worker-2 takes and completes it. |
| 12 | Završi → Ponovno pošalji paket s nalazom | The B-002 replay leaves one match and two completed batches in both rows. |
| 13 | Korak → Otkaži → Vrati postavke | The state changes to Cancelled and then Ready with both counters at zero. |

To test the check itself, choose case 05 and click **Završi** without stopping the first worker. Expect **Provjera nije uspjela** because the recovery events are missing.

### Data and limits

- `fixtures/search-cases.json` holds ten searches. Each `input` contains six form fields. `execution` contains the worker count and batch size. `expected` contains independent checks. The first case also records the sample coordinates and reference values.
- `fixtures/worker-cases.json` holds three action sequences. Use `search_case` to look up the search definition. Worker IDs and event names stay in English internally. The Croatian interface translates them at display time.
- The lab HTML embeds a snapshot of the JSON for offline use. Editing a JSON file does not update the embedded copy. The automated checks read the fixtures and compare actual results with `expected` locally. Keep expected outcomes out of requests.
- The fixed selector supports `x`, `1`, `exp(x)`, `exp(exp(x))`, `ln(x)` and `x^2`. It never executes input as code. The lab uses 2–101 points, 0–2 E operators, 1–3 virtual workers and 1–22 candidates per batch. The table shows all points to explain early rejections. Display rounding does not affect acceptance.
- **Rast broja izraza** shows theoretical counts. For 100 points and a limit of 7 operators, the full pass would have 129,958 candidates and at most 12,995,800 candidate-point checks.

## Scope of verification

A passing lab check applies to the browser model. Real worker recovery, atomic SQLite transactions, replay safety, service failures, persistence and timing require separate verification with the running system. For a manual check, record the target version, case ID, expected and actual outcomes and supporting evidence separately.
