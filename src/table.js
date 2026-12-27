// From a table with one row for each product and week to one series for each product (and store).
import { markEmpty } from "./effect.js";

/** The cells of a text from a CSV file or the clipboard. The sign between the cells is the one that the first lines have most often. */
export function readCsv(text) {
  const start = text.replace(/^\ufeff/, "").replace(/^sep=.\r?\n/i, ""), head = start.slice(0, 5000).replace(/"[^"]*"/g, "").split(/\r?\n/).slice(0, 5);
  const signs = ["\t", ";", ",", "|"].map((sign) => [sign, Math.min(...head.filter((line) => line.trim()).map((line) => line.split(sign).length))]);
  const sign = signs.sort((x, y) => y[1] - x[1])[0][0], rows = [[]];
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
  rows.at(-1).push(cell.trim());
  return rows.filter((row) => row.some(Boolean));
}

// What the columns are called, as the beginning of a word, the best word first. The first kind that fits takes the column.
const NAMES = {
  cost: "cost|cogs|maliyet|kosten|einstand|coût|cout|coste|costo|custo",
  week: "week|date|day|period|hafta|tarih|gün|dönem|woche|datum|semaine|jour|semana|fecha|data|dia",
  store: "store|shop|branch|outlet|location|mağaza|magaza|şube|sube|filiale|markt|magasin|tienda|sucursal|loja|negozio",
  units: "units|qty|quantit|volume|pieces|pcs|adet|aded|miktar|menge|stück|absatz|unité|unidad|cantidad|quantidade|pezzi|sold|unit",
  price: "price|fiyat|preis|prix|precio|preço|preco|prezzo|rrp|list_price",
  revenue: "revenue|sales|turnover|amount|value|ciro|satış|satis|tutar|umsatz|erlös|chiffre|ventes|ventas|importe|receita|vendas|ricav|fatturato",
  product: "product|item|sku|article|description|name|ürün|urun|artikel|produkt|bezeichnung|produit|producto|artículo|articulo|produto|prodotto|code|kod|brand|marka|marke|marque|marca",
};
export const KINDS = ["week", "product", "store", "units", "price", "revenue", "cost"];

/** Which column holds what: {week: 0, product: 1, units: 3, price: 4}. */
export function guess(header) {
  const found = {}, names = header.map((x) => x.toLocaleLowerCase("tr").replaceAll("ı", "i"));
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
  const clean = (x) => String(x ?? "").replace(/[^\d.,()-]/g, "");
  const texts = cells.map(clean).filter(Boolean), last = (x) => Math.max(x.lastIndexOf(","), x.lastIndexOf("."));
  const both = texts.find((x) => x.includes(",") && x.includes("."));
  const one = texts.find((x) => /[.,]/.test(x) && !/^\D*\d{1,3}([.,])\d{3}(\1\d{3})*\D*$/.test(x)); // 1.5 or 12,75, but not 1,234
  const sign = both ? both[last(both)] : one ? one[last(one)] : texts.some((x) => /^0[.,]\d{3}$/.test(x)) ? texts.find((x) => /^0[.,]\d{3}$/.test(x))[1] : null;
  return (cell) => {
    const x = clean(cell);
    if (!/\d/.test(x)) return NaN;
    const number = Number(x.replace(/[()]/g, "").replace(/[.,]/g, (c, i) => (c === sign && i === last(x.replace(/[()]/g, "")) ? "." : "")));
    return /^\(.*\)$/.test(x) ? -number : number;
  };
}

/** A function that reads the dates of one column as days since 1970. 03/04/2026 is ambiguous; a day over 12 anywhere in the column settles it. */
export function days(cells, monthFirst = false) {
  const parts = cells.map((x) => String(x ?? "").match(/^\D*(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/)).filter(Boolean);
  if (parts.some((m) => m[1] > 12)) monthFirst = false; else if (parts.some((m) => m[2] > 12)) monthFirst = true;
  const day = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? Date.UTC(y, m - 1, d) / 864e5 : NaN);
  return (cell) => {
    const x = String(cell ?? "").trim();
    let m;
    if ((m = x.match(/^(\d{4})\D{0,2}W(\d{1,2})\b/i)) || (m = x.match(/^(\d{4})[ ./-]?(\d{2})$/) && Number(x.slice(-2)) <= 53 && x.match(/^(\d{4})[ ./-]?(\d{2})$/))) { // 2026-W07, 202607
      const fourth = day(+m[1], 1, 4); // is always in week 1, and 1970 began on a Thursday
      return fourth - ((fourth + 3) % 7) + 7 * (m[2] - 1);
    }
    if ((m = x.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/)) || (m = x.match(/^(\d{4})(\d{2})(\d{2})$/))) return day(+m[1], +m[2], +m[3]);
    if ((m = x.match(/^\D*(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/))) return day(+m[3] + (m[3] < 100 ? 2000 : 0), +m[monthFirst ? 1 : 2], +m[monthFirst ? 2 : 1]);
    if (/^[34]\d{4}(\.\d+)?$/.test(x)) return Math.floor(x) - 25569; // a day as Excel counts it
    const time = /[a-z]{3}/i.test(x) ? Date.parse(`${x} UTC`) : NaN;
    return Math.floor(time / 864e5);
  };
}

/** {series: [{product, store, units, price, costs, cost()}], weeks: [day, ...], rows, bad}. Throws "columns", "weeks" or "months". */
export function toSeries(rows, columns, monthFirst) {
  const body = rows.slice(1), cells = (kind) => (columns[kind] === undefined ? null : body.map((row) => row[columns[kind]]));
  if (columns.week === undefined || columns.product === undefined || columns.units === undefined || (columns.price === undefined && columns.revenue === undefined)) throw new Error("columns");
  const day = days(cells("week"), monthFirst), read = Object.fromEntries(["units", "price", "revenue", "cost"].filter((kind) => cells(kind)).map((kind) => [kind, numbers(cells(kind))]));
  const known = body.map((row) => day(row[columns.week])), dates = [...new Set(known.filter(Number.isFinite))].sort((x, y) => x - y);
  if (dates.length < 9) throw new Error("weeks");
  const steps = dates.slice(1).map((d, i) => d - dates[i]).sort((x, y) => x - y);
  if (steps[steps.length >> 1] > 8) throw new Error("months");
  const count = Math.floor((dates.at(-1) - dates[0]) / 7) + 1, daily = steps[steps.length >> 1] < 6, found = new Map();
  let bad = 0;
  for (const [i, row] of body.entries()) {
    const week = Math.floor((known[i] - dates[0]) / 7 + (daily ? 0 : 0.2)), units = read.units(row[columns.units]), product = row[columns.product], store = row[columns.store] ?? "";
    const price = read.price ? read.price(row[columns.price]) : read.revenue(row[columns.revenue]) / units;
    if (!product || !(week >= 0) || !(units >= 0) || (!(price > 0) && units > 0)) { bad++; continue; }
    const key = `${product}\n${store}`;
    if (!found.has(key)) found.set(key, { product, store, units: Array(count).fill(NaN), money: Array(count).fill(0), listed: Array(count).fill(NaN), costs: Array(count).fill(NaN) });
    const s = found.get(key), cost = read.cost?.(row[columns.cost]);
    s.units[week] = (s.units[week] || 0) + units;
    if (price > 0) { s.money[week] += price * units; s.listed[week] = price; }
    if (cost >= 0) s.costs[week] = cost;
  }
  const series = [...found.values()].map(({ money, listed, ...s }) => ({
    ...s, price: s.units.map((units, t) => (units > 0 ? money[t] / units : listed[t])),
    cost(from, to) { const list = s.costs.slice(from, to).filter((x) => x >= 0); return list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : NaN; },
  }));
  if (daily && (dates.at(-1) - dates[0] + 1) % 7) for (const s of series) for (const list of [s.units, s.price, s.costs]) list.pop(); // the last week is not over
  series.forEach(markEmpty);
  return { series, weeks: Array.from({ length: count }, (_, i) => dates[0] + 7 * i), rows: body.length, bad };
}
