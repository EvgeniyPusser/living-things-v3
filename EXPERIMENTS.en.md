# Living Things V3 recovery experiment

The baseline compares two physically identical protection actions that draw from different stocks. Both branches face the same second impact at step 3, which destroys C and blocks its port. The extension tests whether the advantage of retaining shared stock persists when an alternate repair, load uncertainty and resupply are available.

## Protocol

Each condition uses 500 pairs with seeds 7–506. External events, the first protection outcome and the post-impact load match within a pair. The same operations ending on the same step use the same random channel. Different operations or completion times can have different outcomes.

- **Bypass Y** takes two steps and uses a separate kit available to both branches. The new support is at (−0.35 m, 0 m), member stiffness is 1 MN/m and the force limit is 0.80 kN. The primary policy tries X first when it can start that job, then Y. It stops after installing either bypass, even if displacement still exceeds the service limit. The sensitivity run enables all three factors and changes only the priority to Y first.
- **Uncertain load** is a single draw from the uniform range 0.85–1.15 kN immediately after the second impact. It stays fixed for the rest of the run. The pre-impact load is 1 kN.
- **Resupply** adds two units to shared stock at step 5. An X installation that relies on this delivery completes at step 7 at the earliest. Loss of structural stability ends further operations.

The table counts branches in service out of 500, with retained stock first. Downtime counts steps out of service from step 3 through 12. Loss of stability is recorded separately.

| Condition | Step 5 | Step 8 | Step 12 |
|---|---:|---:|---:|
| Baseline | 372 / 0 | 372 / 0 | 372 / 0 |
| Bypass Y | 372 / 390 | 456 / 390 | 456 / 390 |
| Uncertain load | 252 / 0 | 252 / 0 | 252 / 0 |
| Bypass Y and uncertain load | 252 / 334 | 312 / 334 | 312 / 334 |
| Resupply | 372 / 0 | 425 / 374 | 425 / 374 |
| Bypass Y and resupply | 372 / 390 | 425 / 458 | 439 / 458 |
| Uncertain load and resupply | 252 / 0 | 296 / 250 | 296 / 250 |
| All three factors, X first | 252 / 334 | 296 / 384 | 305 / 384 |
| All three factors, Y first | 334 / 334 | 384 / 384 | 394 / 384 |

With all three factors enabled, the sign of the difference depends on the repair priority. At 1.08 kN, an intact X bypass gives 0.648 mm vertical displacement, above the 0.62 mm service limit. An intact Y bypass gives about 0.599 mm. Choosing Y first removes the step-8 gap. The modest difference at step 12 is consistent with the retained-stock branch having more stock for additional X attempts after failures. These frequencies are conditional on the geometry, policy, load distribution and failure rules of the test bed.

## Reproduce the runs

Run the following commands from the project folder using Node.js 22 or later.

```sh
node --test model.test.js
node run-experiments.js
```

[Protocol parameters](experiments.json), [model source](model.js), [tests](model.test.js), [experiment runner](run-experiments.js), [baseline trajectories](data/baseline-trajectories.csv), [factorial trials](data/factorial-trials.csv), [sensitivity trials](data/sensitivity-trials.csv).
