// What would have been sold at the old price? For each price change: the units per week before it, moved by what happened at
// the same time to everything whose price stayed the same.
// How far off can that be? The same calculation, done where no price changed, shows it.

export const LONGEST = 13, SHORTEST = 4; // weeks that are compared before and after a change
const NEARBY = 11; // fewer weeks if another change is near: 7 of 10 of them are 8 weeks
const SAME = 0.005, COMPUTED = 0.02; // prices that differ by less are the same price; revenue divided by units moves a little every week

export const median = (list) => { const a = [...list].sort((x, y) => x - y), i = a.length >> 1; return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2; };
export const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
const same = (a, b, by = SAME) => Math.abs(a / b - 1) < by;
const looseness = (series) => (series.computed ? COMPUTED : SAME);
/** Was week t an ordinary week at this price: no offer, not out of stock? */
export const atPrice = (series, t, price) => series.units[t] >= 0 && same(series.price[t], price, looseness(series)) && !series.empty?.[t];

/** The usual price in these weeks, or null if there is none: 7 of 10 weeks must have it. Offers may interrupt it. */
function usualPrice({ price, computed }, from, to) {
  const known = [];
  for (let t = from; t < to; t++) if (price[t] > 0) known.push(price[t]);
  if (known.length < SHORTEST || known.length < 0.7 * (to - from)) return null;
  const usual = known.every((p) => p === known[0]) ? known[0] : median(known); // mostly, and much faster
  return known.filter((p) => same(p, usual, looseness({ computed }))).length >= 0.7 * known.length ? usual : null;
}

/** Units per week at the usual price. Weeks with an offer and weeks without stock are left out. */
function perWeek(series, from, to, price) {
  const units = [];
  for (let t = from; t < to; t++) if (atPrice(series, t, price)) units.push(series.units[t]);
  return units.length >= SHORTEST - 1 ? mean(units) : null;
}

/** Marks weeks in which something that sells 10 or more a week did not sell at all: it was probably not on the shelf. */
export function markEmpty(series) {
  series.empty = series.units.map((units, t) => {
    if (units !== 0) return false;
    const near = series.units.slice(Math.max(0, t - LONGEST), t + LONGEST + 1).filter((x) => x > 0);
    return near.length >= 5 && median(near) >= 10;
  });
}

/** The lasting price changes of one series: [{series, at, from, to, before, after}]; the weeks from..at-1 and at..to-1 are compared. */
export function changes(series) {
  const { price } = series, weeks = price.length, found = [], by = looseness(series);
  let last = 0; // where the present price began
  for (let t = 1; t < weeks; t++) {
    if (!(price[t] > 0) || !(price[t - 1] > 0) || same(price[t], price[t - 1], by)) continue;
    let from = Math.max(last, t - LONGEST), to = Math.min(weeks, t + LONGEST), before, after;
    if (t - from < SHORTEST || to - t < SHORTEST) continue;
    while (!(before = usualPrice(series, from, t)) && t - from > NEARBY) from++;
    while (!(after = usualPrice(series, t, to)) && to - t > NEARBY) to--;
    if (!before || !after || same(after, before, 2 * by) || !same(price[t], after, by)) continue;
    found.push({ series, at: t, from, to, before, after });
    last = t;
  }
  for (const [i, c] of found.entries()) if (found[i + 1]) c.to = Math.min(c.to, found[i + 1].at);
  return found.filter((c) => c.to - c.at >= SHORTEST);
}

/** The peers of a change: everything whose price stayed the same in the same weeks. Products are numbers here.
 *  {of: product → its growths, one for each store; products: from the smallest to the largest; size: product → units per week before;
 *  growths: all of them from low to high, who: the product of each} */
function steady(all, numbers, { from, at, to }) {
  const growths = [], of = [], sizes = [];
  for (const series of all) {
    const price = usualPrice(series, from, at), later = price && usualPrice(series, at, to);
    if (!later || !same(price, later, looseness(series))) continue;
    const a = perWeek(series, from, at, price), b = perWeek(series, at, to, price), n = numbers.get(series.product);
    if (!(a > 0) || b === null || odd(b / a)) continue;
    growths.push([b / a, n]);
    (of[n] ??= []).push(b / a);
    (sizes[n] ??= []).push(a);
  }
  growths.sort((x, y) => x[0] - y[0]);
  const size = sizes.map(mean), products = Int32Array.from(Object.keys(of)).sort((x, y) => size[x] - size[y]);
  return { of, products, size, growths: Float64Array.from(growths, (g) => g[0]), who: Int32Array.from(growths, (g) => g[1]) };
}

/** The half of the peers that sell about as much: what sells little jumps more, and more often upwards. */
function alike({ products, size }, units) {
  const many = Math.max(FEWEST, Math.ceil(products.length / 2)), place = products.reduce((sum, n) => sum + (1 + Math.sign(units - size[n])) / 2, 0); // the smaller ones, and half of those that sell the same
  const start = Math.max(0, Math.min(Math.round(place - many / 2), products.length - many));
  return products.subarray(start, start + many);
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
  const peersAt = new Map(), compared = [], numbers = new Map(); // a number is looked up much faster than a name
  for (const { product } of all) if (!numbers.has(product)) numbers.set(product, numbers.size);
  for (const change of chosen) {
    const { series, from, at, to } = change, when = `${from} ${at} ${to}`;
    if (!peersAt.has(when)) peersAt.set(when, steady(all, numbers, change));
    const was = perWeek(series, from, at, change.before), is = perWeek(series, at, to, change.after);
    if (was > 0 && is !== null) compared.push({ change, was, is, peers: peersAt.get(when), n: numbers.get(series.product) });
  }
  const strange = compared.filter(isOdd).map((c) => c.change), count = (c) => c.peers.products.length, kept = compared.filter((c) => !isOdd(c) && count(c) >= FEWEST);
  if (!kept.length) return { used: [], odd: strange, peers: Math.max(0, ...compared.map(count)) };
  const used = kept.map((c) => ({ ...c, expected: c.was * middle(c.peers.growths), cost: costOf(c.change), similar: alike(c.peers, c.was) }));
  const worth = { units: () => [1, 1], revenue: (c) => [c.change.after, c.change.before], profit: (c) => [c.change.after - c.cost, c.change.before - c.cost] };
  // Give every changed product the luck of a product that sells about as much and whose price stayed the same, and look at one half of the peers at a time.
  const half = new Uint8Array(numbers.size), some = new Float64Array(all.length);
  const usualOfHalf = ({ growths, who }) => {
    let n = 0;
    for (let i = 0; i < who.length; i++) { some[n] = growths[i]; n += half[who[i]]; }
    return n ? middle(some, n) : middle(growths);
  };
  const lucks = Array.from({ length: TIMES }, () => {
    for (let i = 0; i < half.length; i++) half[i] = roll() < 0.5;
    const usual = new Map(), luck = [];
    return Float64Array.from(used, ({ n, peers, similar }) => {
      if (!usual.has(peers)) usual.set(peers, usualOfHalf(peers));
      luck[n] ??= pick(similar, roll);
      return (pick(peers.of[luck[n]] ?? peers.of[pick(similar, roll)], roll) / usual.get(peers)) ** (1 + WIDER / similar.length);
    });
  });
  const result = (which) => {
    const sides = used.map(worth[which]), times = lucks.map((luck) => used.reduce((sum, c, i) => sum + sides[i][1] * c.expected * luck[i], 0)).sort((x, y) => x - y);
    return { with: used.reduce((sum, c, i) => sum + sides[i][0] * c.is, 0), without: times[TIMES / 2], times };
  };
  return { used, odd: strange, peers: Math.min(...used.map(count)), units: result("units"), revenue: result("revenue"), profit: used.every((c) => c.cost >= 0) ? result("profit") : null };
}
const WIDER = 3; // with few peers the range came out too narrow in tests: docs/accuracy.md
/** The unit cost after the change, which would have been the same at the old price. change.cost: a share of the old price, if the table has no costs. */
const costOf = ({ cost, before, series, at, to }) => (cost != null && cost >= 0 ? cost * before : series.cost?.(at, to));
/** The middle one of the first n numbers of a list that is in order. */
const middle = (list, n = list.length) => (list[(n - 1) >> 1] + list[n >> 1]) / 2;
const pick = (list, roll) => list[Math.floor(roll() * list.length)];

/** The values between which 95 of 100 tries lie. */
export const bounds = ({ times }) => [0.025, 0.975].map((share) => times[Math.round(share * (times.length - 1))]);
/** The range that holds 95 of 100 differences between "with" and "without". */
export function range(result) {
  const [low, high] = bounds(result);
  return [result.with - high, result.with - low];
}
/** The same range as shares: each try has its own "without", so each has its own share. null if that can be a loss: there is no share of a loss. */
export function shares(result) {
  const [low, high] = bounds(result);
  return low > 0 ? [result.with / high - 1, result.with / low - 1] : null;
}
