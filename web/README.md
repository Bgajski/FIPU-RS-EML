# EML search in the browser

Open [index.html](index.html) directly in a modern desktop browser. The project includes KaTeX, fonts and the function catalog. It runs offline without a build step. Select **EN** for English or **HR** for Croatian. The guides use the original Croatian labels where helpful.

## First search

1. Keep **Worker simulation** and the default target `exp(x)` on [−1, 1]. The form uses five points, one E operator and tolerance `0.000001`.
2. Choose **Start search**. Two virtual workers each receive three candidates. You can switch tabs within the app while the job runs.
3. Expect six confirmed candidates, two completed batches and one result, `E(x,1)`, with maximum absolute error zero. Select the expression to inspect its tree and the five values.

The interface labels accepted expressions **Numerical match on sampled points**. Even zero sampled error cannot prove identity across the interval.

| Task | Guide |
| --- | --- |
| Check a function, run one candidate at a time or maintain the catalog | [Search and examples](../docs/web/search.md) |
| Stop a worker, follow reassignment, resend a result or export the log | [Worker simulation](../docs/web/simulation.md) |
| Estimate larger workloads, interpret plots or import a timing series | [Planning and performance](../docs/web/performance.md) |
| Reproduce the original exercises | [Search lab](../tests/manual/search/README.md) and [worker exercise](../tests/manual/simulation/README.md) |

## Components and scope

The local client and the simulated workers use the same generator and evaluator. The system and architecture views observe one simulation. Its clock counts logical actions. All jobs and receipts live in the current browser tab. Reloading clears them and any imported measurements.

```mermaid
flowchart TD
    Form["Search form"] --> Local["Local client"]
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
```

[app.js](js/app.js) connects the components. For example, [form.js](js/search/form.js) owns form events and job state. It passes results to [view.js](js/search/view.js) for rendering after [job-status.js](js/services/job-status.js) validates a polled response. The browser loads classic scripts in the order declared in [index.html](index.html). Keep dependencies before their consumers and the startup script last. The [standalone simulation](../tests/manual/simulation/simulation.html) loads a subset of these files.

| Location | Responsibility |
| --- | --- |
| [catalog](js/catalog/) and [reference data](data/references.json) | Supported targets, presets, guided examples and generated offline data |
| [search](js/search/) | Input, limits, rules, local evaluation, form events, guidance and rendering |
| [analysis](js/analysis/) | Candidate list, expression tree, sample table and comparison plots |
| [planning](js/planning/) | Tree counts, workload and memory estimates, planner and growth charts |
| [services](js/services/) | Local, simulation and optional HTTP clients, plus job response checks |
| [simulation](js/simulation/) | Coordinator, virtual workers, scheduling, controls, history and exports |
| [architecture](js/architecture/) | Diagram, batch trace, event playback and accepted result counts |
| [performance](js/performance/) | Independent worker trials, benchmark validation, plots and CSV exports |
| [shared](js/shared/) | Common SVG and CSV helpers |
| [i18n](js/i18n/) | Language selection, translations and decimal formatting |
| [css](css/), [assets](assets/) and [lib](lib/) | Styles, images and bundled third-party files |

## Development checks

Run `node --test` from the repository root with Node.js 24. The [test guide](../tests/README.md) lists the available groups. Tests use built-in modules. The browser itself does not need Node. To serve the page for development, run one of these commands from the same directory and open [the local page](http://127.0.0.1:8000/).

```sh
# Windows
py -m http.server 8000 --bind 127.0.0.1 --directory web

# macOS or Linux
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

This server only serves files. For an offline check, open `web/index.html` directly and repeat the first search.

### Interface language

Croatian is the default. The browser remembers the choice under `eml.language` when local storage is available. Switching languages preserves job state, numerical comparisons and exports. The form accepts both `0,000001` and `0.000001`. The two independent exercises in `tests/manual/` use Croatian.

Add both strings under one English key in [messages.js](js/i18n/messages.js). Use `data-i18n="run"` for a static label or `ui.bind(label, () => ui.t("numericalMatch"))` for a dynamic one. A chart can subscribe with `ui.onChange` and redraw from its last snapshot. Keep job creation, timers and storage separate from redraws. Run `node --test tests/web/i18n/language.test.cjs` to check translations and numerical consistency.

## Backend handoff

The offline application makes no API requests. The [HTTP client](js/services/http-client.js) implements a proposed same-origin contract. Use an injected transport in tests. API names and operator actions are still open for discussion.

| Proposed request | Client method | Behavior |
| --- | --- | --- |
| `GET /api/limits` | `await createHttpClient.connect("/api")` | Require integer maxima for `operators`, `points` and `batch_size` before binding controls. Invalid or missing values reject the connection. |
| `POST /api/jobs` | `createJob(input)` | Send once. A lost response could hide a successful submission. |
| `GET /api/jobs/{job_id}` | `getJob(id)` | Retry a timeout or transport failure at most twice. |

In the proposed system the FastAPI coordinator validates requests, generates and assigns batches, aggregates findings and owns SQLite access. Separate Python workers use synchronous HTTP/JSON via httpx and the Docker Compose service name. See [Luka Blašković’s FastAPI examples](https://gist.github.com/lukablaskovic/417537f934051fe261cdd2f76212475e) for path and body parameters.

Live worker lists, server batch settings, cancellation and job history still require integration. Keep simulation controls separate and retain offline mode. Repeat the first search against the coordinator, then verify [failure recovery and replay](../docs/web/simulation.md#evidence-for-the-running-system) and [coordinator measurements](../docs/web/performance.md#coordinator-measurements) on real processes.
