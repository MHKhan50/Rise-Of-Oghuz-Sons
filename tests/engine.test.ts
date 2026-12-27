import assert from "node:assert/strict";
import { test } from "node:test";

import { resolveBattle, effectivePower, rawStrength, COUNTER_BONUS, COUNTERED_PENALTY } from "../src/engine/combat.ts";
import {
  MAX_OFFLINE_SECONDS, RESOURCE_IDS, armyCap, buildCost, canAfford, gain, newGame, pay, productionPerSecond,
  storageCap, tick, trainCost,
} from "../src/engine/economy.ts";
import { TROOPS } from "../src/data/oghuzData.ts";

const T0 = 1_700_000_000_000;

test("a new game starts unfounded with positive resources and a small army", () => {
  const g = newGame(T0);
  assert.equal(g.tribe, null);
  assert.equal(g.founded, false);
  for (const r of RESOURCE_IDS) assert.ok(g.resources[r] >= 0);
  assert.ok(g.troops.azap + g.troops.okcu + g.troops.sipahi <= armyCap(g));
});

test("passive income never produces gold", () => {
  const g = newGame(T0);
  g.buildings.ciftlik = 10;
  g.buildings.kervansaray = 5;
  assert.equal(productionPerSecond(g, T0).altin, 0);
});

test("tick is capped by storage and never goes negative", () => {
  const g = newGame(T0);
  const after = tick(g, MAX_OFFLINE_SECONDS * 10, T0 + 1);
  const cap = storageCap(g);
  for (const r of RESOURCE_IDS) {
    assert.ok(after.resources[r] >= 0, r);
    if (r !== "celik") assert.ok(after.resources[r] <= cap, r);
  }
  assert.equal(after.lastTick, T0 + 1);
  assert.equal(tick(g, 0, T0), g, "zero seconds returns the same state");
});

test("forging steel uses two iron per steel", () => {
  const g = newGame(T0);
  g.buildings.demirci = 2;
  g.buildings.maden = 0;
  g.resources.demir = 100;
  const after = tick(g, 100, T0);
  const steel = after.resources.celik - g.resources.celik;
  assert.ok(steel > 0);
  assert.ok(Math.abs(g.resources.demir - after.resources.demir - 2 * steel) < 1e-9);
});

test("healing moves wounded troops back without creating troops", () => {
  const g = newGame(T0);
  g.buildings.sifahane = 3;
  g.wounded.azap = 10;
  const after = tick(g, 3600, T0);
  assert.equal(after.wounded.azap, 0);
  assert.equal(after.troops.azap, g.troops.azap + 10);
});

test("building costs rise with level", () => {
  const g = newGame(T0);
  const c1 = buildCost(g, "ciftlik");
  g.buildings.ciftlik += 1;
  const c2 = buildCost(g, "ciftlik");
  for (const k of Object.keys(c1)) assert.ok((c2 as Record<string, number>)[k] > (c1 as Record<string, number>)[k], k);
});

test("pay and gain are consistent with canAfford and the storage cap", () => {
  const g = newGame(T0);
  const cost = trainCost(g, "azap", 5);
  assert.ok(canAfford(g.resources, cost));
  const paid = pay(g.resources, cost);
  for (const [k, v] of Object.entries(cost)) assert.equal(paid[k as keyof typeof paid], g.resources[k as keyof typeof paid] - (v ?? 0));
  const capped = gain(g.resources, { azik: 1e9, celik: 50 }, 1000);
  assert.equal(capped.azik, 1000);
  assert.equal(capped.celik, g.resources.celik + 50, "steel is not capped by storage");
  assert.equal(canAfford(g.resources, { altin: g.resources.altin + 1 }), false);
});

test("counters follow the rock-paper-scissors cycle", () => {
  const beats = Object.fromEntries(Object.entries(TROOPS).map(([k, v]) => [k, v.beats]));
  assert.deepEqual(new Set(Object.values(beats)), new Set(Object.keys(beats)), "each troop type is beaten by exactly one other");
  // a pure force of one type against a pure force of the type it beats gets the counter bonus
  for (const [t, u] of Object.entries(beats)) {
    const mine = { azap: 0, okcu: 0, sipahi: 0, [t]: 100 };
    const theirs = { azap: 0, okcu: 0, sipahi: 0, [u]: 100 };
    assert.equal(effectivePower(mine, theirs), 100 * COUNTER_BONUS);
    assert.equal(effectivePower(theirs, mine), 100 * COUNTERED_PENALTY);
  }
});

test("battles: a much stronger army wins and loses fewer troops than a losing one", () => {
  const g = newGame(T0);
  g.troops = { azap: 200, okcu: 200, sipahi: 0 };
  const easy = resolveBattle(g, { azap: 5, okcu: 5, sipahi: 0 }, 1);
  const hard = resolveBattle(g, { azap: 2000, okcu: 2000, sipahi: 2000 }, 1);
  assert.equal(easy.win, true);
  assert.equal(hard.win, false);
  const lost = (r: typeof easy) => r.losses.azap + r.losses.okcu + r.losses.sipahi + r.wounded.azap + r.wounded.okcu + r.wounded.sipahi;
  assert.ok(lost(easy) < lost(hard));
  for (const t of ["azap", "okcu", "sipahi"] as const) assert.ok(hard.losses[t] + hard.wounded[t] <= g.troops[t]);
});

test("luck only scales the attacker's power", () => {
  const g = newGame(T0);
  const enemy = { azap: 30, okcu: 10, sipahi: 0 };
  const lo = resolveBattle(g, enemy, 0.9);
  const hi = resolveBattle(g, enemy, 1.1);
  assert.equal(lo.defence, hi.defence);
  assert.ok(Math.abs(hi.attack / lo.attack - 1.1 / 0.9) < 1e-9);
  assert.deepEqual(rawStrength(enemy).sipahi, 0);
});
