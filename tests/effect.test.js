import assert from "node:assert/strict";
import { test } from "node:test";
import { changes, judge, markEmpty, range, shares } from "../src/effect.js";
import { example, TRUTH } from "../src/example.js";

function dice(seed) { return () => ((seed = (seed * 48271) % 2147483647) / 2147483647); }

/** A shop with n products over 40 weeks: price 2, cost 1.2; the first `changed` of them cost `price` from week 20 on and sell `units` times as much. */
function shop({ n = 30, changed = 10, price = 2.2, units = 1, noise = 0.2, seed = 1 } = {}) {
  const roll = dice(seed);
  return Array.from({ length: n }, (_, i) => {
    const size = 100 + 400 * roll(), jump = Math.exp(noise * (roll() + roll() + roll() + roll() - 2)), mine = i < changed;
    const series = { product: `p${i}`, store: "", price: Array.from({ length: 40 }, (_, t) => (mine && t >= 20 ? price : 2)), cost: () => 1.2,
      units: Array.from({ length: 40 }, (_, t) => Math.round(size * (1 + 0.2 * Math.sin(t / 6)) * (0.9 + 0.2 * roll()) * (t >= 20 ? jump * (mine ? units : 1) : 1))) };
    markEmpty(series);
    return series;
  });
}
const whole = (series) => judge(series.flatMap(changes), series);

test("a lasting change is found, an offer is not", () => {
  const price = Array(40).fill(2).map((p, t) => (t >= 20 ? 2.2 : p));
  price[10] = 1.5; price[11] = 1.5; price[30] = 1.6;
  const found = changes({ price });
  assert.deepEqual(found.map(({ at, from, to, before, after }) => [at, from, to, before, after]), [[20, 7, 33, 2, 2.2]]);
  assert.deepEqual(changes({ price: Array(40).fill(2).map((p, t) => (t % 3 ? p : 1.5)) }), []); // never settles
  assert.deepEqual(changes({ price: Array(40).fill(2).map((p, t) => (t >= 38 ? 3 : p)) }), []); // too new
  assert.deepEqual(changes({ price: Array(40).fill(NaN) }), []);
  assert.deepEqual(changes({ price: Array(40).fill(2).map((p, t) => (t >= 30 ? 3 : t >= 20 ? 2.5 : p)) }).map((c) => [c.at, c.from, c.to]), [[20, 7, 30], [30, 20, 40]]); // each until the next
  assert.deepEqual(changes({ price: Array(40).fill(2).map((p, t) => (t >= 28 ? 3 : t >= 20 ? 2.5 : p)) }).map((c) => [c.at, c.from, c.to]), [[20, 7, 28], [28, 20, 40]]); // eight weeks between two steps are enough
  const coupons = Array.from({ length: 40 }, (_, t) => (t >= 20 ? 2.2 : 2) * (1 - 0.03 * ((t * 7) % 10) / 10)); // revenue divided by units
  assert.deepEqual([changes({ price: coupons }).length, changes({ price: coupons, computed: true }).map((c) => c.at)], [0, [20]]);
  assert.deepEqual(changes({ price: Array(40).fill(2).map((p, t) => (t >= 26 ? 3 : t >= 20 ? 2.5 : p)) }), []); // two steps at once: which one did it?
});

test("the season is not taken for the price", () => {
  const { units, used, peers } = whole(shop({ noise: 0, units: 0.8 }));
  assert.deepEqual([used.length, peers], [10, 20]);
  assert.ok(Math.abs(units.with / units.without - 0.8) < 0.02, `${units.with / units.without}`);
});

test("money: the cost after the change counts for both prices", () => {
  const { units, revenue, profit } = whole(shop({ noise: 0 }));
  assert.ok(Math.abs(revenue.with / units.with - 2.2) < 1e-9 && Math.abs(revenue.without / units.without - 2) < 0.01);
  assert.ok(Math.abs(profit.with / units.with - 1) < 1e-9 && Math.abs(profit.without / units.without - 0.8) < 0.01);
  const series = shop({ noise: 0 }).map(({ cost, ...s }) => s), found = series.flatMap(changes);
  assert.equal(judge(found, series).profit, null);
  for (const c of found) c.cost = 0.6;
  const { profit: byShare, units: sold } = judge(found, series);
  assert.ok(Math.abs(byShare.with / sold.with - 1) < 1e-9); // 2.2 - 0.6 * 2
});

test("where nothing happened, the answer is rarely sure; where it did, it is not wrong", () => {
  let alarms = 0, inside = 0, wrong = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const [low, high] = range(whole(shop({ price: 2.02, seed })).units);
    alarms += low > 0 || high < 0;
    const cut = whole(shop({ units: 0.7, seed })), [from, to] = range(cut.units).map((x) => x / cut.units.without);
    inside += from < -0.3 && to > -0.3;
    wrong += range(cut.profit)[0] > 0; // with 30% fewer units, profit falls: 0.7 * 1.0 < 0.8
  }
  assert.ok(alarms <= 10, `${alarms} alarms`);
  assert.ok(inside >= 88, `${inside} inside`);
  assert.equal(wrong, 0);
});

test("the range in percent holds the truth when sales go up, too", () => {
  let inside = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const [from, to] = shares(whole(shop({ price: 1.6, units: 2, noise: 0.6, seed })).units);
    inside += from < 1 && to > 1;
  }
  assert.ok(inside >= 88, `${inside} inside`);
  assert.equal(shares({ with: 5, times: Array.from({ length: 1000 }, (_, i) => i / 500 - 1) }), null); // no share of a loss
});

test("launches, ends and empty shelves are left out", () => {
  const series = shop({ noise: 0 });
  for (let t = 20; t < 40; t++) series[0].units[t] = 0; // given up
  for (let t = 0; t < 20; t++) series[1].units[t] = 3; // new
  series[2].units.fill(0, 15, 18); // no stock
  series.forEach(markEmpty);
  const { odd, used } = whole(series);
  assert.deepEqual(odd.map((c) => c.series.product), ["p0", "p1"]);
  const third = used.find((c) => c.change.series.product === "p2");
  assert.ok(Math.abs(third.is / third.expected - 1) < 0.1);
  const small = { units: [2, 0, 3, 1, 0, 2, 0, 1] };
  markEmpty(small);
  assert.ok(small.empty.every((x) => !x)); // for something that sells 2 a week, 0 is a normal week
});

test("large products get the luck of large ones", () => {
  // the small ones jump up or down by half, the large ones by 2%; nothing happened to the ten large ones with a new price
  const series = Array.from({ length: 50 }, (_, i) => {
    const large = i < 30, jump = large ? 1 + 0.02 * (-1) ** i : i % 2 ? 1.5 : 0.7;
    return { product: `p${i}`, store: "", price: Array.from({ length: 40 }, (_, t) => (i < 10 && t >= 20 ? 2.2 : 2)), units: Array.from({ length: 40 }, (_, t) => (large ? 1000 : 20) * (t >= 20 ? jump : 1)), cost: () => 1.2 };
  });
  series.forEach(markEmpty);
  const [low, high] = shares(whole(series).units);
  assert.ok(low > -0.05 && low < 0 && high > 0 && high < 0.05, `${low} ${high}`);
});

test("a large cut may triple the sales", () => {
  const { used, odd } = whole(shop({ noise: 0, price: 1.2, units: 4 }));
  assert.deepEqual([used.length, odd.length], [10, 0]);
});

test("too few products to compare with: no answer", () => {
  const { units, peers, used } = whole(shop({ n: 15, changed: 8 }));
  assert.deepEqual([units, peers, used], [undefined, 7, []]);
  assert.deepEqual(judge([], shop()).peers, 0);
});

test("prices that differ between stores", () => {
  const a = shop({ noise: 0, units: 0.8 }), b = shop({ noise: 0, changed: 0, seed: 1 }).map((s) => ({ ...s, store: "b" }));
  const { units, peers } = whole([...a, ...b]);
  assert.ok(Math.abs(units.with / units.without - 0.8) < 0.02);
  assert.equal(peers, 30); // the same products in the other store count too
});

test("the same table gives the same answer", () => assert.deepEqual(whole(shop()).units.times, whole(shop()).units.times));

test("the example shows what is written in it", () => {
  const { series } = example(Array.from({ length: 40 }, (_, i) => `p${i}`)), found = series.flatMap(changes), up = judge(found.filter((c) => c.after > c.before), series);
  const [low, high] = range(up.units).map((x) => x / up.units.without);
  assert.deepEqual([found.length, up.used.length], [18, 14]);
  assert.ok(low < TRUTH.units && high > TRUTH.units);
});

test("a large table takes no time", () => {
  const series = shop({ n: 3000, changed: 1000 }), start = performance.now();
  whole(series);
  assert.ok(performance.now() - start < 5000);
});

test("600 products whose prices change in different weeks: the page must not stand still", () => {
  const roll = dice(3), series = Array.from({ length: 600 }, (_, i) => ({ product: `p${i}`, store: "", units: Array.from({ length: 150 }, () => 50 + Math.floor(20 * roll())), price: Array.from({ length: 150 }, (_, t) => (i % 2 && t >= 14 + (i % 120) ? 2.2 : 2)) }));
  series.forEach(markEmpty);
  const chosen = series.flatMap(changes), start = performance.now();
  assert.equal(judge(chosen, series).used.length, 300);
  assert.ok(performance.now() - start < 3000, `${performance.now() - start} ms`);
});

test("an offer week does not make a usual price", () => {
  const price = Array(40).fill(2).map((p, t) => (t >= 20 ? 2.2 : t >= 13 ? p : NaN)); // 7 of the 13 weeks before have a price
  assert.deepEqual(changes({ price }), []);
});

test("who is compared with, and with which cost", () => {
  const series = shop({ noise: 0, changed: 10 });
  for (let t = 20; t < 40; t++) series[29].units[t] *= 10; // something else happened to it
  series[28].price = series[28].price.map((p, t) => (t >= 20 ? 3 : p)).map((p, t) => (t % 2 && t >= 20 ? 2 : p)); // no usual price later
  series[0].cost = (from) => (from >= 20 ? 1.2 : 0.1);
  const { used, profit, units } = whole(series);
  assert.equal(used[0].peers.products.length, 18);
  assert.ok(Math.abs(profit.with / units.with - 1) < 1e-9); // the cost after the change: 2.2 - 1.2
  series[0].cost = () => NaN;
  assert.equal(whole(series).profit, null); // one missing cost: no profit
});

test("the range, to the digit: a change of the method must be meant", () => {
  assert.deepEqual(range(whole(shop()).units).map(Math.round), [-614, 450]);
});
