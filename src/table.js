// From a table with one row for each product and week to one series for each product (and store).
import { markEmpty, mean, median } from "./effect.js";

/** The text of a file. What Excel calls CSV is in the code page of the system, here the Turkish one: in Western Europe only six letters of Icelandic differ. Its "Unicode text" is UTF-16. */
export function decode(buffer) {
  const [a, b] = new Uint8Array(buffer);
  try { return new TextDecoder(a === 0xff && b === 0xfe ? "utf-16le" : "utf-8", { fatal: true }).decode(buffer); } catch { return new TextDecoder("windows-1254").decode(buffer); }
}

/** The cells of a text from a CSV file or the clipboard. The sign between the cells is the one that the first lines have most often. */
export function readCsv(text) {
  const start = text.replace(/^\ufeff/, "").replace(/^sep=.\r?\n/i, ""), head = start.slice(0, 5000).replace(/"[^"]*"/g, "").split(/\r?\n/).filter((line) => /[\t;,|]/.test(line)).slice(0, 10);
  const [[sign]] = ["\t", ";", ",", "|"].map((sign) => [sign, median(head.map((line) => line.split(sign).length))]).sort((x, y) => y[1] - x[1]), rows = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < start.length; i++) {
    const c = start[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (start[i + 1] === '"') { cell += c; i++; } else quoted = false;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === sign || c === "\n") { rows.at(-1).push(cell.replace(/\r$/, "").trim()); cell = ""; if (c === "\n") rows.push([]); }
    else cell += c;
  }
  if (quoted) throw new Error("file"); // a quote that nobody closed would swallow the rest of the table
  rows.at(-1).push(cell.trim());
  return rows.filter((row) => row.some(Boolean));
}

// What the columns are called, as the beginning of a word, the best word first. The first kind that fits takes the column.
const NAMES = {
  cost: "cost|cogs|maliyet|alış fiyat|purchase price|buying price|wholesale price|kosten|einstand|coût|cout|coste|costo|custo",
  week: "week|date|day|period|hafta|tarih|gün|dönem|woche|datum|semaine|jour|semana|fecha|data|dia",
  store: "store|shop|branch|outlet|location|mağaza|magaza|şube|sube|filiale|markt|magasin|tienda|sucursal|loja|negozio",
  price: "net price|net fiyat|selling price|sales price|satış fiyat|unit price|price|fiyat|preis|prix|precio|preço|preco|prezzo|rrp", // before the units: "unit price"
  units: "units sold|quantity sold|qty sold|sales quantity|sales qty|sales units|satış ade|satış mik|satılan|units|qty|quantit|volume|pieces|pcs|adet|aded|miktar|menge|stück|absatz|unité|unidad|cantidad|quantidade|pezzi|sold|unit",
  revenue: "net revenue|net sales|net satış|net tutar|net ciro|revenue|sales|turnover|amount|value|ciro|satış|satis|tutar|umsatz|erlös|chiffre|ventes|ventas|importe|receita|vendas|ricav|fatturato",
  product: "product name|product code|ürün ad|ürün kod|stok adı|stok kod|sku|product|item|article|description|name|ürün|urun|artikel|produkt|bezeichnung|produit|producto|artículo|articulo|produto|prodotto|code|kod|brand|marka|marke|marque|marca",
};
export const KINDS = ["week", "product", "store", "units", "price", "revenue", "cost"];

/** Which column holds what: {week: 0, product: 1, units: 3, price: 4}. */
export function guess(header) {
  const found = {}, names = header.map((x) => String(x).toLocaleLowerCase("tr").replaceAll("ı", "i"));
  for (const [kind, words] of Object.entries(NAMES)) {
    for (const word of words.replaceAll("ı", "i").split("|")) {
      const at = names.findIndex((name, i) => new RegExp(`(^|[^\\p{L}])${word}`, "u").test(name) && !Object.values(found).includes(i));
      if (at >= 0) { found[kind] = at; break; }
    }
  }
  if (found.units === undefined && found.price !== undefined && found.revenue !== undefined) { found.units = found.revenue; delete found.revenue; } // "sales" beside a price
  return found;
}

/** A function that reads the numbers of one column: is the comma in "1,234" a decimal sign? The whole column decides. */
export function numbers(cells) {
  const clean = (x) => String(x ?? "").replace("−", "-").replace(/\p{L}+\.?/gu, "").replace(/[^\d.,()-]/g, ""); // "Rs. 120": that point is not in the number
  const texts = cells.filter((x) => typeof x !== "number").map(clean).filter(Boolean), last = (x) => Math.max(x.lastIndexOf(","), x.lastIndexOf("."));
  const both = texts.find((x) => x.includes(",") && x.includes("."));
  const one = texts.find((x) => /[.,]/.test(x) && !/^\D*\d{1,3}([.,])\d{3}(\1\d{3})*\D*$/.test(x)); // 1.5 or 12,75, but not 1,234
  const sign = both ? both[last(both)] : one ? one[last(one)] : texts.some((x) => /^0[.,]\d{3}$/.test(x)) ? texts.find((x) => /^0[.,]\d{3}$/.test(x))[1] : null;
  return (cell) => {
    if (typeof cell === "number") return cell; // from Excel: nothing to guess
    if (/^-?[\d.]+e[+-]?\d+$/i.test(cell)) return Number(cell); // R writes 100000 as 1e+05
    const x = clean(cell), digits = x.replace(/[()]/g, "");
    if (!/\d/.test(x)) return NaN;
    const number = Number(digits.replace(/[.,]/g, (c, i) => (i === last(digits) && (c === sign || digits.length - i !== 4) ? "." : ""))); // 3,20 can only be 3.2, whatever the rest of the column says
    return /^\(.*\)$/.test(x) ? -number : number;
  };
}

const SHORT = /^\D*(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/; // 03/04/2026: a number over 12 anywhere in the column settles which one is the month
const short = (cells) => cells.map((x) => String(x ?? "").match(SHORT)).filter(Boolean);
/** Can nobody tell day and month apart in this column? */
export const ambiguous = (cells) => { const parts = short(cells); return parts.length > 0 && !parts.some((m) => m[1] > 12 || m[2] > 12); };

/** A function that reads the dates of one column as days since 1970. */
export function days(cells, monthFirst = false) {
  const parts = short(cells);
  if (parts.some((m) => m[1] > 12)) monthFirst = false; else if (parts.some((m) => m[2] > 12)) monthFirst = true;
  const day = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? Date.UTC(y, m - 1, d) / 864e5 : NaN);
  const six = /^(\d{4})[ ./-]?(\d{2})$/, weeks = cells.some((x) => String(x ?? "").trim().match(six)?.[2] > 12); // 2026-07 is a month, unless the column goes on to 2026-13
  return (cell) => {
    const x = String(cell ?? "").trim();
    let m;
    if ((m = x.match(/^(\d{4})\D{0,2}W(\d{1,2})\b/i)) || (weeks && (m = x.match(six)) && m[2] <= 53)) { // 2026-W07, 202613
      const fourth = day(+m[1], 1, 4); // is always in week 1, and 1970 began on a Thursday
      return fourth - ((fourth + 3) % 7) + 7 * (m[2] - 1);
    }
    if ((m = x.match(six))) return day(+m[1], +m[2], 1);
    if ((m = x.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/)) || (m = x.match(/^(\d{4})(\d{2})(\d{2})$/))) return day(+m[1], +m[2], +m[3]);
    if ((m = x.match(SHORT))) return day(+m[3] + (m[3] < 100 ? 2000 : 0), +m[monthFirst ? 1 : 2], +m[monthFirst ? 2 : 1]);
    if (/^[34]\d{4}(\.\d+)?$/.test(x)) return Math.floor(x) - 25569; // a day as Excel counts it
    const time = /jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i.test(x) && /\d{4}|\d\D+\d/.test(x) ? Date.parse(`${x} UTC`) : NaN; // Chrome takes "Week 7" for July 2001 and "Jul-26" for the 26th of July 2001
    return Math.floor(time / 864e5);
  };
}

/** Beside a revenue, "cost" is mostly the cost of all units in the row. That one moves with the units from week to week; the cost of one unit does not. rows: [[product and store, units, cost], ...] */
function isOfRow(rows) {
  const seen = new Map();
  let more = 0;
  for (const [key, units, cost] of rows) {
    if (!(units > 0 && cost > 0)) continue;
    const whole = Math.log(cost), each = Math.log(cost / units), last = seen.get(key);
    if (last) more += Math.abs(whole - last.whole) - Math.abs(each - last.each);
    seen.set(key, { whole, each });
  }
  return more > 1e-6; // not 0: these are rounded numbers
}

/** The names of rows that an export added, such as "Total" or "All stores": every week they have as many units as all the others together. */
function sums(series, name, by) {
  const groups = new Map(), found = new Map();
  for (const s of series) if (groups.has(s[by])) groups.get(s[by]).push(s); else groups.set(s[by], [s]);
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    const all = list[0].units.map((_, t) => list.reduce((sum, s) => sum + (s.units[t] || 0), 0)), weeks = all.filter((x) => x > 0).length;
    for (const s of list) found.set(s[name], found.get(s[name]) !== false && weeks > 0 && all.filter((x, t) => x > 0 && Math.abs(2 * (s.units[t] || 0) - x) <= 0.001 * x).length >= 0.9 * weeks);
  }
  return [...found].filter(([, is]) => is).map(([x]) => x);
}

/** {series: [{product, store, units, price, computed, costs, cost()}], weeks: [day, ...], rows, bad, costOfRow, totals: [name, ...]}. Throws "columns", "weeks" or "months". */
export function toSeries(rows, columns, monthFirst) {
  const body = rows.slice(1), cells = (kind) => (columns[kind] === undefined ? null : body.map((row) => row[columns[kind]]));
  if (columns.week === undefined || columns.product === undefined || columns.units === undefined || (columns.price === undefined && columns.revenue === undefined)) throw new Error("columns");
  const day = days(cells("week"), monthFirst), read = Object.fromEntries(["units", "price", "revenue", "cost"].filter((kind) => cells(kind)).map((kind) => [kind, numbers(cells(kind))]));
  const known = body.map((row) => day(row[columns.week])), sorted = [...new Set(known.filter(Number.isFinite))].sort((x, y) => x - y);
  const dates = sorted.filter((d) => Math.abs(d - sorted[sorted.length >> 1]) < 3650); // a slip like the year 9999 would make 416,000 weeks
  if (dates.length < 9 || known.filter(Number.isFinite).length < body.length / 2) throw new Error("weeks");
  const steps = dates.slice(1).map((d, i) => d - dates[i]).sort((x, y) => x - y), step = steps[steps.length >> 1], daily = step < 6;
  if (step > 8) throw new Error("months");
  const weekOf = (date) => Math.floor((date - dates[0]) / 7 + (daily ? 0 : 0.2)), count = weekOf(dates.at(-1)) + 1; // a weekly date may be a day early, after a holiday
  const costOfRow = Boolean(read.cost) && isOfRow(body.map((row) => [`${row[columns.product]}\n${row[columns.store]}`, read.units(row[columns.units]), read.cost(row[columns.cost])]));
  const found = new Map();
  let bad = 0;
  for (const [i, row] of body.entries()) {
    const week = weekOf(known[i]), units = read.units(row[columns.units]), price = read.price ? read.price(row[columns.price]) : read.revenue(row[columns.revenue]) / units, product = String(row[columns.product] ?? ""), store = String(row[columns.store] ?? "");
    if (!product || !(week >= 0 && week < count) || !(units >= 0) || (!(price > 0) && units > 0)) { bad++; continue; }
    const key = `${product}\n${store}`;
    if (!found.has(key)) found.set(key, { product, store, units: Array(count).fill(NaN), money: Array(count).fill(0), listed: Array(count).fill(NaN), costs: Array(count).fill(NaN) });
    const s = found.get(key), cost = read.cost?.(row[columns.cost]) / (costOfRow ? units : 1);
    s.units[week] = (s.units[week] || 0) + units;
    if (price > 0) { s.money[week] += price * units; s.listed[week] = price; }
    if (cost >= 0 && cost < Infinity) s.costs[week] = cost;
  }
  const all = [...found.values()];
  // Most programs write no row for a week without a sale. If there is no 0 in the table, a week that is missing between two sales is one.
  if (!all.some((s) => s.units.includes(0))) {
    const open = Array.from({ length: count }, (_, t) => all.some((s) => s.units[t] > 0));
    for (const { units } of all) {
      const sold = units.flatMap((x, t) => (x > 0 ? [t] : []));
      for (let t = sold[0]; t < sold.at(-1); t++) if (open[t] && !(units[t] > 0)) units[t] = 0;
    }
  }
  const series = all.map(({ money, listed, ...s }) => {
    let last = NaN; // a week without a sale often has no price: the one before it still holds
    const price = s.units.map((units, t) => { last = units > 0 ? money[t] / units : listed[t] || last; return units >= 0 ? last : NaN; });
    return { ...s, price, computed: !read.price, cost(from, to) { const list = s.costs.slice(from, to).filter((x) => x >= 0); return list.length ? mean(list) : NaN; } };
  });
  if (daily && (dates.at(-1) - dates[0] + 1) % 7) for (const s of series) for (const list of [s.units, s.price, s.costs]) list.pop(); // the last week is not over
  series.forEach(markEmpty);
  const products = sums(series, "product", "store"), stores = sums(series, "store", "product");
  return { series: series.filter((s) => !products.includes(s.product) && !stores.includes(s.store)), weeks: Array.from({ length: count }, (_, i) => dates[0] + 7 * i), rows: body.length, bad, costOfRow, totals: [...products, ...stores] };
}
