# Planning and performance

[Frontend](../../web/README.md) · [Search examples](search.md#guided-examples) · [Worker simulation](simulation.md)

The planner counts possible work, the simulator counts logical actions and the example plots use fictional durations. Only an independently verified coordinator run provides timing evidence.

## Planning and execution

The workload figures next to the function describe the current search. Expand **Plan a larger search** to explore a separate set of numbers. Changing that panel or the charts never starts a job, clears a result or replaces the input on the left. **Show on chart** copies the current workload. **Workload chart** and **Memory model** copy the planner's values, including custom sample counts and batch sizes.

| Context | Scope | Meaning |
| --- | --- | --- |
| Local search and simulation | 0–2 operators, 2–101 points | At most 22 expressions. The form may raise the minimum if a lower setting cannot reach a known match. |
| Simulation | 1–10 virtual workers, 1–22 candidates per batch | One active simulation. A worker count above the number of batches is allowed to demonstrate idle capacity. |
| Planner and growth chart | 0–10 operators, 2–101 points, 1–1,000 per batch | Arithmetic only. The reference trial uses seven operators. The larger trial uses eight. Nine and ten exceed the proposed budget. |
| Server | Explicit connection only | A future coordinator must publish and enforce the supported limits. The number of running worker processes belongs to the deployment. |
| Benchmark import | Separate file validation | Only a verified coordinator run can support a performance claim. |

[Search limits](../../web/js/search/limits.js) keep the execution and planning policies separate. With 101 points and 500 candidates per batch, the full workload grows as follows.

| Maximum operators | Candidates | Batches | Checks per full pass |
| ---: | ---: | ---: | ---: |
| 7 | 129,958 | 260 | 13,125,758 |
| 8 | 862,118 | 1,725 | 87,073,918 |

Raising the limit to eight introduces 732,160 more trees. A domain error can stop work early. A retry can repeat work. A node bound is independent of the actual number of bytes occupied by a process.

Enter 17 points, batch size 127, nine workers and eight operators in the planner. Open **Memory model**. With two queued batches, the node bound is 23,749. **Back to search** preserves the original settings.

## Performance study

All views work offline. The controls in **Rast izraza** change only the theoretical workload. **Mjerenja** separates the experiments into independent views.

| View | What to check | Unit |
| --- | --- | --- |
| Rast izraza → Vremenska složenost | Choose one operator and five points. Six candidates require up to 30 checks and 70 node visits. | Checks, visits |
| Rast izraza → Prostorna složenost | At k = 7, B = 500 and q = 2, try 1, 3 and 10 workers. Expect bounds of 22,500, 37,500 and 90,000. | Tree nodes |
| Mjerenja → Usporedba radnika | Keep batch size 3. Case 02 takes 38, 20, 15, 10, 10, 10, 8, 5, 5 and 5 ticks with 1 to 10 workers. | Simulation ticks |
| Mjerenja → Računski primjer | Inspect nine fictional values, medians of 10, 5 and 21 seconds and speedups of 1, 2 and 0.476. Adjust the serial fraction and export the example. | Example only |
| Mjerenja → Stvarna mjerenja | Starts empty. Only import a comparable nine-run series from a future coordinator. | Milliseconds in the table, seconds on the plot |

### Work and space

For $j$ operators, there are $C_j$ ordered full binary tree shapes, where $C_j$ is the $j$th Catalan number. Each of the $j+1$ leaves can be `x` or `1`. The chart counts all syntax trees before simplification without building them.

$$
A(j)=C_j 2^{j+1}, \qquad N(k)=\sum_{j=0}^{k} A(j)
$$

With $m$ sample points and an operator limit $k$, a full pass without retries checks $mN(k)$ candidate-point pairs and visits $m\sum_{j=0}^{k}(2j+1)A(j)$ nodes. Assuming constant work per node, evaluation takes $O(mN(k)(2k+1))$ operations. Early rejection can reduce this count. Actual duration requires measurement.

Retaining all trees separately takes $O(N(k)(2k+1))$ nodes. In a streaming model, let $q$ be the number of queued batches, $n$ the active worker count and $B$ the batch size. A bound on the number of nodes held in batches is

$$
\min(N(k), (q+n)B) \cdot (2k+1).
$$

This excludes copies, the generator, job metadata, findings and process overhead. Each worker also needs samples and a recursion stack of depth at most $k+1$. The browser simulator builds all trees up front. Actual peak memory requires separate measurement.

### Reading the plots

The simulator uses independent, local instances of the existing worker model. The step plot divides candidates in distinct completed batches by all candidates. For case 02 with B = 3, the distribution of eight batches across three workers is 3 + 3 + 2. Short final batches contribute only their own size. Changing these examples leaves the active search untouched.

The time plot shows three runs per worker count in repetition order and a median line. The speedup plot compares T1/Tn with a baseline at 1, an ideal line n and Amdahl's model 1 / (s + (1 − s) / n). The slider changes the hypothetical serial fraction s only. The default 20% is an illustration. A ratio below one is a slowdown. Compare T3 directly with T2 to assess a third worker. Throughput divides the theoretical candidate count by the median in seconds for a complete search. Inspect all observations for scatter before interpreting small differences.

## Coordinator measurements

The target workload of 100,000–1,000,000 candidates at about 100 points is an estimate to verify. Keep **Mjerenja → Stvarna mjerenja** empty until real measurements are available. The [benchmark tests](../../tests/web/performance/benchmarks.test.cjs) use synthetic inputs.

1. On one machine, run the same search three times each with 1, 2 and 3 workers without deliberate failures. Fix the function, interval, sample points, tolerance, operator limit and batch size.
2. Start a monotonic clock on the coordinator immediately before generating the first candidate. Stop after aggregation and final storage. Include assignment, transfer, waiting and computation.
3. Retain all nine raw durations. Report the median $T_n$ for each worker count and speedup $S_n = T_1/T_n$, including any slowdown. Keep the machine ID, revision, inputs and results with the data.

### Import a JSON series

Use **Učitaj JSON koordinatora** to read one UTF-8 JSON array up to 1 MiB. No server request is made. Each of the nine objects must have the following fields.

| Field | Rule |
| --- | --- |
| `source`, `status` | `"coordinator"` and `"completed"` |
| `simulated`, `failure_injected` | Both boolean `false` |
| `machine_id` | Same nonempty string in all runs |
| `job_id` | If supplied, include a unique nonempty string on every run |
| `workers`, `repetition` | Each combination of 1, 2 and 3 exactly once |
| `elapsed_ms` | Finite number between `0.000001` and `Number.MAX_SAFE_INTEGER` milliseconds, inclusive |
| `input` | Object with identical `reference`, `from`, `to`, `points`, `operators`, `tolerance` and `batch_size` |

The adapter accepts 0–10 operators, 2–10,001 equally spaced points and a positive integer batch size. It uses the same reference list and numeric checks as the form. These are current viewer limits. The format is a proposal for a future file exchange. A local file cannot prove its own origin, measurement boundaries or equal findings. Verify the input, job IDs, code revision, logs and results separately. The browser does not persist the file. A rejected import clears the plot and disables export. Use **Očisti prikaz** to return to the empty state.

### Export and testing

**Izvezi primjer u CSV** writes `EML-example.csv` with `source=example` in each record. **Izvezi CSV** is available only after successful import and writes `EML-benchmarks.csv` with `source=coordinator`. Files contain a header and nine rows ordered by workers then repetition, UTF-8 with BOM, comma delimiter, decimal point and CRLF. Each row retains the original duration, the group median and unrounded speedup, search conditions, theoretical count and throughput. Identifier fields are quoted and protected against formula interpretation. The serial slider and simulator ticks never enter the export.

Run `node --test`. In the browser, try to import a simulation export from **Sustav** and confirm rejection. Then open the example, export it and verify nine example rows. Reloading the page must leave the real measurement table empty. This frontend includes no measured coordinator durations.
