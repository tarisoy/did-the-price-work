// An invented supermarket, so that the page shows something before a file is chosen. What the prices really did is written here.
import { markEmpty } from "./effect.js";

export const TRUTH = { rise: 0.08, units: -0.07 }; // 14 prices went up by 8% in week 60, and 7% fewer were sold because of it

export function example(names) {
  let seed = 11;
  const roll = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), luck = () => (roll() + roll() + roll() + roll() - 2) * 1.7; // close to a normal distribution
  const weeks = Array.from({ length: 78 }, (_, i) => 20094 + 7 * i), mood = weeks.map((_, t) => 1 + 0.06 * Math.sin(t / 8.3) + 0.03 * luck());
  const series = names.map((product, i) => {
    const size = 60 + 900 * roll() ** 2, base = Math.round(80 + 520 * roll()) / 100, cost = base * (0.62 + 0.14 * roll());
    const change = i < 14 ? [60, 1 + TRUTH.rise, 1 + TRUTH.units] : i < 18 ? [30 + 4 * i - 56, 0.9, 1.16] : null;
    let trend = 1;
    const price = [], units = [];
    for (const t of weeks.keys()) {
      const later = change && t >= change[0], offer = i % 5 === 3 && t % 19 === 7;
      trend *= 1 + 0.018 * luck();
      price.push(Math.round(100 * base * (later ? change[1] : 1) * (offer ? 0.8 : 1)) / 100);
      units.push(Math.round(size * mood[t] * trend * (1 + 0.07 * luck()) * (later ? change[2] : 1) * (offer ? 1.7 : 1)));
    }
    return { product, store: "", units, price, cost: () => cost };
  });
  series.forEach(markEmpty);
  return { series, weeks };
}
