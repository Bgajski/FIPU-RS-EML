# EML search · Phase 1B

This Croatian desktop interface runs small EML searches locally. It works offline and uses the same fixed input syntax and test cases as the search lab. It creates no worker processes and writes no database records.

## Run and verify

1. Extract `1B-01-candidates.zip` at the repository root. It contains the complete local web app and `tests/analysis.test.cjs`. Later 1B archives contain changed files only. Apply them at the same root in ascending order, merging directories and replacing the matching files. Save any local edits first. After each step, reload the page and use the check at the end of this file.
2. To compare with the optional lab, extract `01a-test-scenarios-hr-v2.zip` once at the same root. Open `tests/lab.html`, select case 01 and choose **Završi**.
3. Open `web/index.html` and choose **Pokreni pretragu**. Compare the result with the reference case below.
4. Run `node --test tests/analysis.test.cjs` at the repository root. If you have the lab, run `node --test tests/phase1.test.cjs tests/analysis.test.cjs` to include the original fixtures. Tests use Node.js built-ins. The UI runs without Node.js.

For HTTP development on Windows you can serve this folder from the repository root with `py -m http.server 8000 --bind 127.0.0.1 --directory web`. The static server serves files only. It does not expose a job API.

### Reference case

Search for `exp(x)` on [−1, 1] using five evenly spaced points, a maximum of one E operator, a tolerance of 0.000001 and a batch size of 3. The default local client processes two batches sequentially. The lab separately simulates two workers.

| Outcome | Expected |
| --- | --- |
| Candidates | 6 of 6 |
| Batches | 2 of 2 |
| Match | `E(x,1)` |
| Maximum absolute error | 0 |

An accepted expression carries the Croatian label **Numeričko podudaranje na uzorkovanim točkama** (“Numerical match on sampled points”). Zero error on a finite sample cannot prove identity over the entire interval. The equality E(x,1) = exp(x) follows separately from ln(1) = 0.

### Supported inputs

- Exact references after trimming outer whitespace are `x`, `1`, `exp(x)`, `exp(exp(x))`, `ln(x)` and `x^2`. Only predefined functions and TeX strings are used. User strings are never evaluated as code.
- Finite, increasing bounds, 2–101 distinct points, 0–2 E operators and a positive finite tolerance. The small local limits are development choices. The two decimal separators are supported for bounds and tolerance.
- Candidates use leaves `x`, `1` and ordered pairs `E(a,b) = exp(a) − ln(b)`. Reject the entire candidate after the first undefined or non-finite value. Use unrounded values to test whether the maximum absolute error is strictly smaller than the tolerance.
- Reference errors block creation. An invalid candidate only removes that candidate. Editing a field clears the previous result. Reset restores the defaults.

## Where the backend fits

```mermaid
flowchart TD
    Form["Search form and result view"] --> Client["Selected client in js/app.js"]
    Client --> Local["Local client (default)"]
    Client -.-> HTTP["HTTP client (optional)"]
    HTTP -.-> Coordinator["FastAPI coordinator (planned)"]
    Workers["Python workers using httpx (planned)"] -.-> Coordinator
    Coordinator -.-> DB["SQLite (planned)"]
```

| File | Role |
| --- | --- |
| `js/search-input.js` | Allowlisted references, input checks and sample values |
| `js/search-form.js` | Form state, sequential status reads, progress and rendered results |
| `js/local-engine.js` | Ordered tree generation, local evaluation and batch counters |
| `js/services/local-client.js` | Local job lifecycle, automatic batches and analysis snapshots |
| `js/analysis/` | Interactive views for local results |
| `js/services/http-client.js` | Optional HTTP requests with timeouts and bounded retries for missing read responses |
| `js/app.js` | Selects the client passed to the form |

### Proposed API contract

Route names and keys are a proposal. No live coordinator is included. The form uses two asynchronous methods for remote searches. Local analysis is optional and separate. When the server supports this contract, serve the web files and API from the same origin and change the client binding in `js/app.js` to `createHttpClient("/api", {operators: 2, points: 101})`. Set the limits to those actually agreed with the server. Keep the local binding for offline use. Adapt different server field names in the HTTP client.

**Create a job** with `createJob(input)` using `POST /api/jobs`.

```json
{"reference":"exp(x)","from":-1,"to":1,"points":5,"operators":1,"tolerance":0.000001,"batch_size":3}
```

The response must include a nonempty string `job_id`, for example `{"job_id":"example-1"}`. Worker deployment and test expectations stay out of the web request. The server must validate the entire request independently.

**Read a snapshot** with `getJob(id)` using `GET /api/jobs/{job_id}`. The example below is illustrative.

```json
{
  "job_id":"example-1",
  "status":"completed",
  "total_candidates":6,
  "completed_candidates":6,
  "total_batches":2,
  "completed_batches":2,
  "matches":[{"expression":"E(x,1)","max_abs_error":0}]
}
```

The proposed states are `queued`, `running`, `completed`, `cancelled` and `failed`. While totals are unknown use zero counters. Counts describe completed batches and their candidates. Only completed responses need a matches array. The HTTP client sends one request at a time. Each request has an eight-second timeout. A transport failure or timeout allows two additional attempts per status read. Job creation is never automatically repeated. Polls are independent request-response exchanges. The page stays usable between requests.

## Roadmap beyond local search

- **Phase 2A** will connect the simulated worker model to a shared job state. Exercise loss, reassignment, duplicate submission and cancellation with simulated data.
- **Phase 2B** will bind operator views to job and worker lists, error events, editable settings and cancellation. Render workers from returned records without assuming a fixed pool of three. Reserve the measurements view for real runs.
- **Live verification** needs a FastAPI coordinator with exclusive SQLite access and independent Python workers pulling and returning batches via HTTP/JSON and Docker Compose service names. Log the same batch ID across expiry and reassignment. Save findings and completion atomically for a valid unfinished batch. Replay the same submission with a match and compare both stored counts.
- **Benchmark** the same workload three times each with 1, 2 and 3 workers on one machine, with no intentional failures. Hold reference, interval, sample points, tolerance, operator limit and batch size constant. Use the coordinator's monotonic clock immediately before generation through aggregation and final storage. Include assignment, transfer, waiting and computation. Show nine durations, medians and speedups T1/Tn, including slowdowns. No production timings have been recorded here.

## Phase 1B · Local analysis

The numbered updates extend the existing search page. Open `web/index.html` directly and run the default example. The local client exposes a read-only analysis snapshot alongside the existing job contract. The HTTP client still reads summaries only. No executable expressions or operator trees are received from the network.

The ordered tree and its evaluator live in `js/local-engine.js`. The rendering code lives in `js/analysis/`. User input clears old results and selection. The local limit stays at 2 operators and 101 points. All UI labels are in Croatian.

The search stops evaluating a candidate on its first invalid sample. Inspecting its details may recompute later samples to explain the rejection. A finite value later in the interval does not change the search decision.

### 1B.1 · Show all local candidates and rejection reasons

Select **Svi kandidati**. Check the six rows for case 01. Inspect `E(1,x)`, which is invalid at the first point, and `E(x,1)`, which has zero error.

### 1B.2 · Visualize ordered EML trees at a selected point

Choose `E(x,1)` and **Točka x** equal to 0. Check the leaf values 0 and 1 and the root value 1. Try `exp(exp(x))` with two operators to see a nested tree.

### 1B.3 · Inspect reference values and absolute errors by sample

Run `x^2` on [0, 1] with 3 points and zero operators. Select `x` at 0.5. Its error is 0.25. With two points this same candidate passes.

### 1B.4 · Plot sampled values and errors against tolerance

Switch between **Vrijednosti** and **Pogreške**. Select a plotted point and verify that the table and tree use the same x. The lines join samples only.

### 1B.5 · Plot theoretical growth of ordered EML trees

Open **Rast izraza**. For 100 points and a limit of 7 operators, expect 129,958 trees and at most 12,995,800 checks. This view never enumerates those trees.

### 1B.6 · Step through local candidates one at a time

Click **Korak po korak** for the first candidate. Use **Sljedeći kandidat** until step 4, `E(x,1)`. **Dovrši pretragu** yields the automatic result. **Prekini** releases the form.

A step inspects one tree on the sample. Step 4 finds a numerical match for the default reference. The second batch still has two candidates left, so the count of confirmed matches changes only at step 6. Repeated reads of a job never advance it. The manual controls are local only. Cancelling a local run discards its unfinished work.

To compare modes, finish the default search once with **Sljedeći kandidat** and once with **Pokreni pretragu**. Both runs must report six candidates, two completed batches and one match with zero error. A local batch boundary only simulates the point at which a result becomes visible. Database consistency and worker failures require separate tests with a real coordinator.
