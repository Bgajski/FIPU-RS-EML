# Search and examples

[Frontend](../../web/README.md) · [Worker simulation](simulation.md) · [Planning and performance](performance.md)

Open `web/index.html` in a desktop browser. **Lokalni izračun** lets you inspect individual candidates. **Simulacija radnika** groups them into batches and simulates worker assignments.

## A sample search

In **Simulacija radnika**, keep `exp(x)`, bounds −1 and 1, five points, at most one E, tolerance 0.000001, two virtual workers and three candidates per batch. Choose **Pokreni pretragu**. Opening **Sustav** or **Rast izraza** leaves the job running. Expect six confirmed candidates in two batches and a single result, `E(x,1)`, with maximum absolute error zero.

Use increasing finite bounds, 2–101 distinct evenly spaced points including the endpoints, 0–2 E operators and a positive finite tolerance. Both decimal separators are supported.

The generator uses ordered trees over x, 1 and E(a,b) = exp(a) − ln(b). Reject a candidate on the first invalid or non-finite value. Use the unrounded maximum absolute error and the strict comparison `maximum < tolerance`. Each accepted expression is labeled **Numeričko podudaranje na uzorkovanim točkama** (Numerical match on sampled points). Even zero sampled error cannot prove identity throughout the interval.

For a slower walkthrough, select **Lokalni izračun** and **Korak po korak**. The first step checks `x`. Continue until you see `E(x,1)`, then finish. The candidate table shows each inspection. The match counter updates only when its whole batch finishes.

At the point `x = 0`, the result is `exp(0) − ln(1) = 1`. Compare that tree with `E(1,x)` at `x = −1`. Its right argument makes the logarithm undefined, so the evaluator rejects the whole candidate. The sample table remains available to explain each value.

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

## Form limits and explanations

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

## Guided examples

Select a case under **Demonstracijski primjeri** to see its recommended settings. The blue strip shows the function, interval, point count, E limit, tolerance, worker count and batch size. **Učitaj primjer** loads the original mathematical inputs and batch size, including the deliberate errors in 08–10. The frontend calculates a worker count for each preset. **Usporedi radnike** compares the recommended version without changing the open search or creating a job in its history. Loading or correcting an example never starts a job. The previous job remains available in the system view. Both the form and example controls stay locked while a search runs.

The preset belongs to the example. For instance, 03 and 06 both use `x^2` but compare different sample counts. After changing a parameter or a worker setting, choose **Vrati preporuku** to restore the values in the strip. **Vrati primjer** restores the original exercise, including any deliberate error. To leave an example, choose the empty option, change the function or run mode, or reset the form. Changing the language keeps the current settings.

Run `node --test tests/web/catalog/scenario-presets.test.cjs` to verify the presets. The original lab fixtures keep their numbering and values. The last example opens a chart only.

| Case | Check |
| --- | --- |
| 01, 02 | Run the simple and nested exponential. Expect `E(x,1)` among six candidates and `E(E(x,1),1)` among 22. |
| 03, 06 | Change from two to three points on [0, 1]. The candidate `x` matches `x^2` at both endpoints. It misses the midpoint by 0.25. |
| 04, 07 | The maximum error of `x` is 1. It fails at tolerance 1 and passes at 1.00001. |
| 05, 12, 13 | Use **Prvi korak** and follow the [worker exercises](simulation.md#trace-the-work) for loss, replay and cancellation. |
| 08 | Both bounds start at 1. Set **Do** to 2. The five points become 1, 1.25, 1.5, 1.75 and 2. Expect one match, `E(x,1)`. |
| 09 | Set **Od** to 0.5. All five arguments of `ln(x)` are positive. The search finishes with no matches at this limit. |
| 10 | Reduce **Do** from 710 to 709.5. Both exponential values are finite. Floating-point rounding hides the subtraction of `ln(x)` at this scale, so both `E(x,x)` and `E(x,1)` pass on these two points. |
| 11, 14 | Candidate overflow still allows `x` to match in 11. In 14, the completed search has no matches. |
| 15 | **Otvori graf** shows a full-pass estimate at seven operators, 101 points and batch size 500. The 129,958 candidates give 13,125,758 possible checks. No job starts and no timing is recorded. |

For a separate manual check, choose **Složene** and `e-ln(x)`. The preset uses five points between 0.5 and 2. Run the search and inspect `E(1,x)`. Its maximum error on this sample is zero. Change the lower bound to 0 and verify that the feedback identifies the first invalid point.

## Catalog maintenance

[references.json](../../web/data/references.json) is the source for stable IDs, exact syntax, categories, display formulas, domain keys and recommended settings. Browser and Node evaluations select a trusted implementation in [input.js](../../web/js/search/input.js). A future coordinator can read this JSON and map the syntax to its own trusted implementations by ID. It must validate all request parameters and recompute the samples. The request keeps the existing `reference` string and numeric parameters. The client never sends executable expressions.

The source [lab fixtures](../../tests/fixtures/) retain the original inputs and execution settings. The frontend calculates a recommended worker count separately. After a catalog or fixture change, rebuild the browser copy from the repository root.

```sh
node scripts/web/build-catalog.cjs
node --test
```

Keep [the generated copy](../../web/js/catalog/data.js) with its source changes. The browser can read it directly from disk. It contains reference metadata and case inputs without expected search results. The [standalone lab](../../tests/manual/search/lab.html) embeds a separate snapshot of the fixtures. When changing a fixture, synchronize that snapshot as well. The tests compare the copies and check syntax, domain errors, overflow and agreement between local and simulated searches.
