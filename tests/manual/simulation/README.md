# Coordinator and worker simulation

Open [simulation.html](simulation.html) in a desktop browser. This exercise runs offline and shares the browser application’s generator, validator and evaluator. It never uses the HTTP client. See the [search lab](../search/README.md) for individual candidate values. There are no independent processes or database writes.

From the project root run `node --test tests/web/simulation/simulation.test.cjs`. Node.js 24 was used during development. No package installation is needed.

| Setting | Default | Scope |
| --- | --- | --- |
| Reference | `exp(x)` | Also try `exp(exp(x))` with two operators |
| Interval and sample | [−1, 1], five points | Both endpoints included |
| Tolerance | 0.000001 | Strict upper bound |
| Workers | 2 | One to ten virtual workers for these experiments |
| Batch size | 3 | One to four in the exercise, one to 22 in the model |

## Walkthrough

1. **Baseline.** Choose **Korak** once. Two workers claim separate batches. After each worker checks three candidates, both submit at tick 5. Only `E(x,1)` matches. The scheduler uses logical ticks. Do not convert them to seconds.
2. **Case 05.** Choose **Novi pokus**, **Korak**, **Zaustavi radnika 1**, then **Završi**. For B-001 expect worker-1 at tick 1, expiry at tick 3, worker-2 on attempt 2 at tick 6 and completion at tick 10. A heartbeat renews a live assignment. A stopped worker sends no heartbeat. The coordinator returns its expired batch to the queue.
3. **Case 12.** Finish a fresh default job and choose **Ponovi predaju**. Repeat after case 05. The driver reuses the saved request for the batch containing a match. Both before and after the replay expect one match and two completed batches. A changed response is a conflict, not a replay.
4. **Case 13.** Choose `exp(exp(x))`, **Korak**, **Otkaži**, then **Novi pokus**. No work is reassigned after cancellation. A fresh job has empty counters. If a batch had already been committed, it would remain in the cancelled job.

## What to check before integrating

Trace the same batch ID across two attempts and check that stale messages cannot complete it. Explain why re-evaluation can occur even though only one receipt is accepted. A simulation receipt is only an in-memory model. Repeat the checks with actual processes, logs and a single SQLite transaction on the coordinator before presenting live evidence. Numerical identity on an interval cannot be inferred from sample agreement.
