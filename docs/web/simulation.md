# Worker simulation

[Frontend](../../web/README.md) · [Search examples](search.md#guided-examples) · [Planning and performance](performance.md)

Open `web/index.html` and choose **Simulacija radnika**. One tab runs one active simulation at a time. All assignments, results and event logs live in memory. Export them before reloading the page.

A tick represents one action per available worker. A worker renews the lease while checking candidates. The assignment expires after two ticks without renewal. Each accepted submission is identified by job, batch, worker and attempt. Confirmed counters are derived from accepted records only. Snapshot reads cause no progress. The two-tick lease, range of 1–10 workers and range of 1–22 candidates per batch are simulation choices.

## Choose the simulated pool

The [project specification](../FIPU-EML-CRO.pdf) describes an expandable worker pool, a failure experiment with two workers and a nine-run series with 1, 2 and 3 workers. Ten is the upper limit chosen for this browser exercise. The real coordinator must report its actual capacity.

In **Sustav → Sljedeći posao**, choose a batch size from 1 to 22. **Automatski broj radnika** starts enabled. It updates the worker count when you change the reference, operator limit or batch size. Selecting a count from 1 to 10 turns automatic selection off. This manual choice persists through parameter edits. Check the box again or choose **Primijeni preporučeni broj radnika** in Search to resume automatic selection. Loading a new example, applying a preset or resetting the controls also restores automatic selection. A running job locks the pool.

**Automatska veličina paketa** can optimize the batch size for a manually selected worker count. **Optimiziraj oba parametra** compares all useful batch sizes and worker counts. It chooses the lowest completion tick, then the fewest workers, then the fewest batches and finally the smallest batch size.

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

Try pinning one worker in case 02 with **Automatska veličina paketa** enabled. Expect one batch of 22 and 24 ticks. Select **Optimiziraj oba parametra** to restore eight workers. Load case 05 to restore the two-worker, three-candidate settings for recovery and replay.

Use **Usporedi radnike** under any runnable example to open **Mjerenja → Usporedba radnika**. The comparison runs ten isolated simulations and highlights the first minimum in green. Click a worker count in the table to compare its progress with the one-worker baseline. Changing the case restores its own batch size. The comparison never populates the real timing series.

Run `node --test tests/web/simulation/worker-plan.test.cjs tests/web/performance/worker-comparison.test.cjs tests/web/catalog/catalog.test.cjs` to compare estimates with all 660 operator, batch size and worker count combinations, check all 14 runnable examples and verify the 23 reference presets.

### Worker slots

**Arhitektura** always shows ten places. Dark green means busy, light green means selected or idle, red means stopped and grey means outside this job. The online count includes busy workers. A blue link identifies the batch in progress. Only workers in this job appear in the simulation data.

With five workers, one operator and batch size three, the six candidates form two batches. Two workers claim work, three remain idle and five slots stay grey. For ten simultaneous claims, select two operators and batch size one. This produces 22 batches. The worker comparison and the space estimate accept up to ten workers. The measured series stays fixed at 1, 2 and 3 workers.

## Trace the work

Load **05 · Ispad radnika** under **Demonstracijski primjeri** with two workers, batch size three and the reference `exp(x)`. Confirm that the simulator uses the published settings before you begin.

1. **Loss.** Choose **Prvi korak**. The first claims are already visible. Choose **Zaustavi radnika 1** before submission and then **Završi**. Filter the log by B-001. Expect worker-1 on attempt 1, expiry at tick 3, worker-2 on attempt 2 at tick 6 and completion at tick 10.
2. **Replay.** Choose **Ponovi predaju**. The original B-002 request includes a match. Both counter rows must contain one match and two completed batches. Repeat with a fresh job without failure. Conflicting or stale submissions are rejected.
3. **Cancellation.** Start another job with **Prvi korak**, then choose **Otkaži**. Only already committed batches remain. Active leases are cancelled. A new search gets a new ID.
4. **Inspect.** Use **Preuzmi JSON** for the job snapshot, including the input, worker states, batches, ordered events and replay comparison if performed. Export before refreshing. The `simulated` field is true. This snapshot documents a browser simulation.

To verify language switching, load example **05** again and press **Prvi korak**. The simulation pauses after the first assignments. Select **EN**. The same job and batch B-001 should still appear at step 1. Press **Stop worker 1** and **Finish**, then select **HR**. The job should show six confirmed candidates, two completed batches and one match. On **Arhitektura**, check that B-001 moved from worker 1 to worker 2. Repeat a submission and confirm that both counts stay unchanged.

### Export the tab history

| Control in **Sustav** | Download | Use |
| --- | --- | --- |
| **Izvezi sve poslove u CSV** | `EML-jobs.csv` | Compare the inputs, state and confirmed counts of all jobs, newest first. |
| **Dnevnik CSV** | `EML-S-001-events.csv` for job S-001 | Follow each event, worker, batch, attempt and expiry in order. |
| **Preuzmi JSON** | Single job snapshot | Inspect nested worker and batch states, results and any replay proof. |

Both CSV files contain UTF-8 with a BOM, comma delimiters, decimal points and `source=simulation`. If a spreadsheet places everything in one column, import the file with a comma separator. The event file uses `sequence` to order events that share a tick. For a return, `previous_batch_id` refers to the lost assignment and `batch_id` stays empty. The `automatic` field records the return policy for the stop and return events. A tick records order. Only the real coordinator can provide measured durations.

Run `node --test tests/web/simulation/worker-pool.test.cjs tests/web/architecture/architecture.test.cjs` from the project root for the recovery, layout and CSV checks.

## Follow a batch in the architecture view

The **Arhitektura** tab starts with the planned HTTP links and the private SQLite connection. Once a simulated job starts, the diagram shows the latest simulation in this tab, including its job ID. A solid blue line connects each busy worker to the coordinator. The thicker line marks the selected batch. R1 and R2 stand for worker-1 and worker-2. The storage node displays in-memory receipts. Changing settings for the next job leaves the existing job intact.

Load **05 · Ispad radnika** and press **Prvi korak**. In **Arhitektura** or **Sustav**, choose a worker holding a batch. At least one other worker must stay online. Stopping a worker pauses the simulation. The return policy is captured at the moment of failure.

1. For manual return, leave **Automatski povratak** unchecked. Press **Zaustavi radnika 1** and advance **Korak** five times. At tick 6, worker 2 takes B-001 on attempt 2. Press **Vrati radnika** while the job is running. Worker 1 turns green and can request new work. B-001 stays with worker 2. Press **Završi** to finish at tick 10. Choosing **Završi** before a manual return completes the job with worker 1 still offline.
2. Repeat the test with **Automatski povratak** checked before stopping worker 1. The coordinator records reassignment first and return second at tick 6. After completion, inspect these two events separately in playback. Both policies give the same one match and two committed batches.

Waiting for reassignment before return is a teaching choice. It keeps both worker IDs visible in the recovery example. Returning to the pool never renews the expired assignment. A worker can pull another available batch on the next tick.

![Worker 2 takes B-001 on the second attempt](../../web/assets/architecture-recovery.png)

| Tick | Event | Confirmed batches | Matches |
| --- | --- | --- | --- |
| 1 | Each worker claims a separate batch. Worker 1 stops. | 0 | 0 |
| 3 | B-001 expires. Worker 2 is still busy. | 0 | 0 |
| 5 | Worker 2 submits B-002. | 1 | 1 |
| 6 | Worker 2 pulls B-001. | 1 | 1 |
| 6 | Worker 1 returns after reassignment if requested. | 1 | 1 |
| 10 | Worker 2 completes B-001. | 2 | 1 |

**Reproduciraj** plays the event log after completion or cancellation. Use the event selector, slider or previous and next buttons to inspect a prefix of the log. Several entries can share a tick. The paused reading view uses recorded assignments and completion counts. It cannot infer individual candidate checks between events. Moving through the log never submits work or changes the live job.

**Na kraj** returns to the latest state. For a completed job with a match, **Ponovi predaju** sends the original in-memory request again. In the example the coordinator recognizes B-002 as a duplicate. Compare the before and after rows on **Sustav** and the two zero deltas on **Arhitektura**. The two tick-10 events have different meanings. The first accepts B-001 and the second ignores a repeated submission for B-002. The real measurement table stays empty.

For cancellation, start another manual job, cancel it and inspect the last event. Already accepted batches retain their counts. In a separate run, load case 14 and complete the search without matches. Neither case allows resubmission.

The exported simulation log includes the current expiry tick on a worker stop and the number of matches on each accepted completion. These two fields let playback reconstruct counter history. A refresh clears the browser state.

## Evidence for the running system

Use the simulation as a rehearsal. Repeat both checks with real worker processes and retain coordinator logs and database counts separately from simulated exports.

1. Stop the first worker after pickup and before submission. Record both worker IDs, the same batch ID, expiry, reassignment and completion.
2. For a valid assignment on an unfinished batch, the coordinator must insert matches and mark the batch complete in one SQLite transaction. Resend the exact request for a batch containing at least one match. Compare stored matches and completed batches before and after the replay. Both counts must remain unchanged.

Expiry allows another worker to compute a batch again. In the proposed system the coordinator must check ownership and completion inside the same transaction so that each batch contributes results only once. The browser model alone cannot demonstrate atomic database writes.
