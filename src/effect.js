// What would have been sold at the old price? For each price change: the units per week before it, moved by what happened at
// the same time to everything whose price stayed the same.
// How far off can that be? The same calculation, done where no price changed, shows it.

export const LONGEST = 13, SHORTEST = 4; // weeks that are compared before and after a change
const SAME = 0.005; // prices that differ by less are the same price

const median = (list) => { const a = [...list].sort((x, y) => x - y), i = a.length >> 1; return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2; };
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
const same = (a, b) => Math.abs(a / b - 1) < SAME;

/** The usual price in these weeks, or null if there is none: 7 of 10 weeks must have it. Offers may interrupt it. */
function usualPrice(price, from, to) {
  const known = [];
  for (let t = from; t < to; t++) if (price[t] > 0) known.push(price[t]);
  if (known.length < SHORTEST || known.length < 0.7 * (to - from)) return null;
  const usual = median(known);
  return known.filter((p) => same(p, usual)).length >= 0.7 * known.length ? usual : null;
}

/** Units per week at the usual price. Weeks with an offer and weeks without stock are left out. */
function perWeek(series, from, to, price) {
  const units = [];
  for (let t = from; t < to; t++) if (series.units[t] >= 0 && same(series.price[t], price) && !series.empty?.[t]) units.push(series.units[t]);
  return units.length >= SHORTEST - 1 ? mean(units) : null;
}

/** Marks weeks in which something that sells 10 or more a week did not sell at all: it was probably not on the shelf. */
export function markEmpty(series) {
  series.empty = series.units.map((units, t) => {
    if (units !== 0) return false;
    const near = [...series.units.slice(Math.max(0, t - LONGEST), t + LONGEST + 1)].filter((x) => x > 0);
    return near.length >= 5 && median(near) >= 10;
  });
}

/** The lasting price changes of one series: [{series, at, from, to, before, after}]; the weeks from..at-1 and at..to-1 are compared. */
export function changes(series) {
  const { price } = series, weeks = price.length, found = [];
  let last = 0; // where the present price began
  for (let t = 1; t < weeks; t++) {
    if (!(price[t] > 0) || !(price[t - 1] > 0) || same(price[t], price[t - 1])) continue;
    const from = Math.max(last, t - LONGEST), to = Math.min(weeks, t + LONGEST);
    if (t - from < SHORTEST || to - t < SHORTEST) continue;
    const before = usualPrice(price, from, t), after = usualPrice(price, t, to);
    if (!before || !after || Math.abs(after / before - 1) < 0.01 || !same(price[t], after)) continue;
    found.push({ series, at: t, from, to, before, after });
    last = t;
  }
  for (const [i, c] of found.entries()) if (found[i + 1]) c.to = Math.min(c.to, found[i + 1].at);
  return found.filter((c) => c.to - c.at >= SHORTEST);
}

/** The peers of a week: everything whose price stayed the same around it. {growths: [[product, growth], ...] from low to high, of: product → its growths} */
function steady(all, { from, at, to }) {
  const growths = [], of = new Map();
  for (const series of all) {
    const price = usualPrice(series.price, from, at), later = price && usualPrice(series.price, at, to);
    if (!later || !same(price, later)) continue;
    const a = perWeek(series, from, at, price), b = perWeek(series, at, to, price);
    if (!(a > 0) || b === null || odd(b / a)) continue;
    growths.push([series.product, b / a]);
    of.set(series.product, [...(of.get(series.product) ?? []), b / a]);
  }
  return { growths: growths.sort((x, y) => x[1] - y[1]), of, products: [...of.keys()] };
}

/** Sales that tripled or fell to a third: a launch, a missing delivery, a product that is given up. Hardly the price, unless that moved a lot. */
const odd = (growth, move = 1) => Math.max(growth, 1 / growth) >= 3 * Math.max(move, 1 / move) ** 2;
const isOdd = (c) => odd(c.is / c.was, c.change.after / c.change.before);

export const FEWEST = 8, TIMES = 1000; // products to compare with; how often the calculation is repeated

/** The same numbers for the same file each time. */
function dice(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** What did these price changes do, all together?
 *  {used, odd, peers, units, revenue, profit}; used: [{change, was, is, expected, peers, cost}] in units per week.
 *  units, revenue and profit: {with, without, times}: per week with the new prices, expected at the old ones, and 1,000 values from
 *  low to high that would be as good a guess. profit is null if a cost is missing. Without enough peers there is no units. */
export function judge(chosen, all, roll = dice()) {
  const peersAt = new Map(), compared = [];
  for (const change of chosen) {
    const { series, from, at, to } = change, when = `${from} ${at} ${to}`;
    if (!peersAt.has(when)) peersAt.set(when, steady(all, change));
    const was = perWeek(series, from, at, change.before), is = perWeek(series, at, to, change.after);
    if (was > 0 && is !== null) compared.push({ change, was, is, peers: peersAt.get(when) });
  }
  const strange = compared.filter(isOdd).map((c) => c.change), count = (c) => c.peers.products.length, kept = compared.filter((c) => !isOdd(c) && count(c) >= FEWEST);
  if (!kept.length) return { used: [], odd: strange, peers: Math.max(0, ...compared.map(count)) };
  const used = kept.map((c) => ({ ...c, expected: c.was * middle(c.peers.growths), cost: costOf(c.change) }));
  const worth = { units: () => [1, 1], revenue: (c) => [c.change.after, c.change.before], profit: (c) => [c.change.after - c.cost, c.change.before - c.cost] };
  // Give every changed product the luck of a product whose price stayed the same, and look at one half of the peers at a time.
  const lucks = Array.from({ length: TIMES }, () => {
    const half = new Map(), luck = new Map(), usual = new Map();
    const drawn = (product) => { if (!half.has(product)) half.set(product, roll() < 0.5); return half.get(product); };
    return used.map(({ change: { series }, peers }) => {
      if (!usual.has(peers)) { const some = peers.growths.filter(([product]) => drawn(product)); usual.set(peers, middle(some.length ? some : peers.growths)); }
      if (!luck.has(series.product)) luck.set(series.product, pick(peers.products, roll));
      const growth = pick(peers.of.get(luck.get(series.product)) ?? peers.of.get(pick(peers.products, roll)), roll);
      return (growth / usual.get(peers)) ** (1 + WIDER / peers.products.length);
    });
  });
  const result = (which) => {
    const sum = (side, luck) => used.reduce((total, c, i) => total + worth[which](c)[side] * (luck ? c.expected * luck[i] : c.is), 0), times = lucks.map((luck) => sum(1, luck)).sort((x, y) => x - y);
    return { with: sum(0), without: times[TIMES / 2], times };
  };
  return { used, odd: strange, peers: Math.min(...used.map(count)), units: result("units"), revenue: result("revenue"), profit: used.every((c) => c.cost >= 0) ? result("profit") : null };
}
const WIDER = 2; // with few peers the range came out too narrow in tests: docs/accuracy.md
/** The unit cost after the change, which would have been the same at the old price. change.cost: a share of the old price, if the table has no costs. */
const costOf = (change) => (change.cost >= 0 && change.cost !== null ? change.cost * change.before : change.series.cost?.(change.at, change.to));
/** The middle one of growths that are in order. */
const middle = (growths) => (growths[(growths.length - 1) >> 1][1] + growths[growths.length >> 1][1]) / 2;
const pick = (list, roll) => list[Math.floor(roll() * list.length)];

/** The range that holds 95 of 100 differences between "with" and "without". */
export function range({ with: now, times }) {
  const at = (share) => times[Math.min(times.length - 1, Math.max(0, Math.round(share * (times.length - 1))))];
  return [now - at(0.975), now - at(0.025)];
}
