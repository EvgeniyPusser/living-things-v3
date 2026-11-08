"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("./model");

const near = (value, expected) => assert.ok(Math.abs(value - expected) < 1e-6, value + " ≠ " + expected);

test("initial axial forces satisfy equilibrium in both directions", () => {
  const { response } = model.initial();
  const bars = Object.values(response.bars);
  near(bars.reduce((sum, bar) => sum + bar.nx * bar.force, 0), 0);
  near(bars.reduce((sum, bar) => sum + bar.ny * bar.force, 0), -1);
  near(response.displacement[1], -0.5);
  near(response.bars.R.force, -Math.SQRT1_2 / 2);
  assert.equal(response.bars.R.limit, 0.8);
});

test("stiffening L overloads R only with the experiment's reduced limit", () => {
  const frame = model.step(model.initial("strengthen"), "stiffen");
  near(frame.response.overloads.R, -0.4040610178);
  assert.equal(frame.parts.R.status, "failed");
  assert.equal(frame.response.stable, true);
  assert.equal(frame.response.service, false);
  assert.equal(model.step(model.initial(), "stiffen").parts.R.status, "installed");
});

test("the rescue branches match physically before the separate port-destroying impact", () => {
  const origin = model.initial();
  const keep = model.run(origin, "local");
  const spend = model.run(origin, "shared");
  assert.deepEqual(keep[1].response, spend[1].response);
  assert.equal(keep[1].parts.C.damage, 0.25);
  assert.equal(keep[2].parts.C.status, "installed");
  assert.equal(keep[3].parts.C.status, "failed");
  assert.ok(keep[3].parts.C.blocked && keep[3].lossAnnounced);
  assert.equal(keep[3].response.stable, true);
  assert.equal(keep[3].response.service, false);
  assert.equal(keep[3].parts.R.status, "installed");
  near(keep[3].response.bars.R.force, -Math.SQRT1_2);
  near(keep[3].response.displacement[1], -1);
  assert.equal(keep[4].job.due, 5);
  assert.equal(keep[4].parts.X.status, "stock");
  near(keep[5].response.displacement[1], -0.6);
  near(keep[5].response.displacement[0], -0.2);
  assert.equal(keep[5].response.service, true);
  assert.equal(spend[8].response.service, false);
  assert.equal(origin.stock.shared, 2);
});

test("bounded reachability distinguishes a time limit from blocked recovery", () => {
  const keep = model.run(model.initial(), "local");
  const spend = model.run(model.initial(), "shared");
  assert.deepEqual(model.reachability(keep[1]).routes, ["L+R+X"]);
  assert.deepEqual(model.reachability(spend[1]).routes, []);
  assert.equal(model.reachability(spend[1]).permanentLoss, false);
  assert.equal(model.reachability(keep[3], 1).permanentLoss, false);
  assert.deepEqual(model.reachability(keep[3], 1).routes, []);
  assert.equal(model.reachability(spend[3]).permanentLoss, true);
  assert.equal(model.reachability(model.run(model.initial("rescue", { load: 0.8 }), "shared")[3]).permanentLoss, false);
});

test("early alarm supports containment and repair; the missed packet changes the decision", () => {
  const active = model.run(model.initial("early"), "auto");
  const missed = model.run(model.initial("early", { missEarly: true }), "auto");
  assert.ok(active[1].response.service && active[1].observation.alarm);
  near(active[1].observation.deviation, -55.55555556);
  assert.equal(active[2].response.service, true);
  assert.equal(missed[1].observation.value, null);
  assert.equal(missed[2].response.service, false);
  assert.equal(active[6].parts.C.damage, 0);
});

test("strength-only weakening is invisible until later load causes a cascade", () => {
  const frames = model.run(model.initial("hidden"), "auto");
  assert.equal(frames[1].response.service, true);
  assert.equal(frames[1].observation.deviation, 0);
  assert.deepEqual(Object.keys(frames[3].response.overloads), ["C", "L", "R"]);
  assert.equal(frames[3].collapsed, true);
  assert.equal(model.available(frames[3], "mount"), false);
});

test("centres compete for a shared slot and coordination can continue repair", () => {
  const root = model.initial("centres");
  const coordinated = model.run(root, "cooperative");
  const firstA = model.run(root, "firstA");
  const firstB = model.run(root, "firstB");
  const clash = model.run(root, "conflict");
  assert.equal(coordinated[2].response.service, true);
  assert.equal(coordinated[6].parts.C.damage, 0);
  assert.equal(firstA[6].parts.C.damage, 0.375);
  assert.equal(firstB[2].response.service, false);
  assert.equal(clash[2].parts.C.damage, 0.55);
  assert.equal(clash[2].stock.repair, root.stock.repair - 1);
});

test("failed mount consumes stock and cannot be repeated without enough material", () => {
  const origin = model.initial("route", { forcedMountFailure: true });
  const frames = model.run(origin, "recover");
  assert.equal(frames[2].stock.shared, 0);
  assert.equal(frames[3].parts.X.status, "stock");
  assert.equal(frames[3].response.service, false);
  assert.throws(() => model.step(frames[3], "mount"), /недоступно/);
});

test("assembly keeps identities and replacement changes identity at the same ports", () => {
  const assembly = model.run(model.initial("assembly"), "passive", 3);
  assert.equal(assembly[0].parts.C.status, "stock");
  assert.equal(assembly[3].parts.C.uid, assembly[0].parts.C.uid);
  assert.equal(assembly[3].response.service, true);
  const lost = model.step(model.initial("route", { blockPort: false }));
  const replaced = model.step(model.step(lost, "replace"));
  assert.notEqual(replaced.parts.C.uid, lost.parts.C.uid);
  assert.deepEqual(model.passport(replaced, "C").ports, model.passport(lost, "C").ports);
  assert.deepEqual(replaced.parts.C.replacements, [lost.parts.C.uid]);
  assert.equal(replaced.response.service, true);
});

test("manual disturbances are branch-local and enforce valid inputs", () => {
  const root = model.initial("early");
  assert.throws(() => model.step(root, "wait", { target: "X", amount: 0.2 }), /Недопустимое/);
  const branch = model.step(root, "wait", { target: "L", amount: 0.2 });
  assert.equal(root.parts.L.damage, 0);
  assert.equal(branch.parts.L.damage, 0.2);
  assert.equal(branch.parts.C.damage, 0.2);
});

test("paired stochastic experiments reproduce frequencies and retain matched initial rescue", () => {
  const root = model.initial("rescue", { seed: 7, stochastic: true });
  assert.deepEqual(model.run(root, "local")[1].response, model.run(root, "shared")[1].response);
  const names = ["local", "shared"];
  const result = model.ensemble(root, names);
  assert.deepEqual(result, model.ensemble(root, names));
  assert.equal(result[0].restored, 372);
  assert.equal(result[1].restored, 0);
});

test("refill restores an otherwise exhausted branch with a two-tick delay", () => {
  const history = model.run(model.initial("rescue", { refill: { tick: 5, amount: 2 } }), "shared");
  assert.equal(history[3].stock.shared, 0);
  assert.equal(model.reachability(history[3]).permanentLoss, false);
  assert.equal(history[5].stock.shared, 2);
  assert.equal(history[6].job.due, 7);
  assert.equal(history[7].parts.X.status, "installed");
  assert.equal(history[7].response.service, true);
});

test("independent kit and repair priority change the available route", () => {
  const root = model.initial("rescue", { alternative: true, postImpactLoad: [1.08, 1.08] });
  const keep = model.run(root, "local");
  const spend = model.run(root, "shared");
  assert.equal(keep[3].load[1], spend[3].load[1]);
  assert.equal(keep[5].parts.X.status, "installed");
  assert.equal(keep[5].response.service, false);
  assert.equal(spend[5].parts.Y.status, "installed");
  assert.equal(spend[5].response.service, true);
  assert.equal(spend[5].stock.shared, 0);
  assert.equal(spend[5].stock.kit, 0);
  const keepY = model.run(model.initial("rescue", { ...root.config, preferAlternative: true }), "local");
  assert.deepEqual(keepY[5].response, spend[5].response);
});

test("full protocol exports the expected pairs, frames and priority sensitivity", () => {
  const { baseline, trials, sensitivityTrials, summary } = require("./run-experiments").simulate();
  assert.equal(baseline.length, 9000);
  assert.equal(trials.length, 8000);
  assert.equal(sensitivityTrials.length, 1000);
  assert.equal(new Set(trials.map(row => row.slice(0, 3).join("/"))).size, 8000);
  for (let index = 0; index < trials.length; index += 2) {
    // Within each seed/condition pair, the load and first rescue outcome match.
    assert.deepEqual(trials[index].slice(3, 5), trials[index + 1].slice(3, 5));
  }
  assert.deepEqual(summary.conditions[0].results[1],
    { tick: 8, local: 372, shared: 0, localOnly: 372, sharedOnly: 0 });
  const main = summary.conditions.at(-1).results[1];
  const sensitivity = summary.sensitivity.results[1];
  assert.deepEqual([main.local, main.shared, sensitivity.local, sensitivity.shared], [296, 384, 384, 384]);
});
