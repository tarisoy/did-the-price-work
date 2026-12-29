import { atPrice, bounds, changes, FEWEST, judge, range, shares } from "./effect.js";
import { example } from "./example.js";
import { fill, firstLanguage, LANGUAGES, WORDS } from "./languages.js";
import { ambiguous, decode, guess, KINDS, readCsv, toSeries } from "./table.js";
import { readXlsx } from "./xlsx.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const svg = (tag, attributes, ...children) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
};

// ---- language and numbers ----
const chosen = () => { try { return localStorage.getItem("did-the-price-work language"); } catch { return null; } };
let language = Object.hasOwn(WORDS, chosen()) ? chosen() : firstLanguage(navigator.languages);
let t = WORDS[language];
const number = (x, digits = Math.abs(x) < 100 && x % 1 ? 2 : 0) => x.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const minus = (text) => text.replace("-", "−");
const signed = (x) => minus(x.toLocaleString(language, { signDisplay: "exceptZero", maximumFractionDigits: Math.abs(x) < 10 ? 1 : 0 }));
const percent = (x, sign = "exceptZero") => minus(x.toLocaleString(language, { style: "percent", signDisplay: sign, maximumFractionDigits: Math.abs(x) < 0.1 ? 1 : 0 }));
const day = (d, style = { day: "numeric", month: "short", year: "numeric" }) => new Date(d * 864e5).toLocaleDateString(language, { ...style, timeZone: "UTC" });

// ---- the table ----
let table = null; // {name, rows, columns, monthFirst, joined, others}; null: the example
let data, all, direction = "rises", month = "", one = null, share = "";

async function open(file) {
  say(t.reading);
  await new Promise((done) => setTimeout(done, 30));
  try {
    const read = /\.xlsx$/i.test(file.name) ? await readXlsx(file) : [readCsv(decode(await file.arrayBuffer()))];
    const sheets = read.map((rows) => rows.slice(rows.findIndex((row) => row.filter((x) => x !== "").length > 2))).filter((rows) => rows[0].length > 2); // without a title above the table
    if (!sheets.length) throw new Error("file");
    const [first] = sheets, alike = sheets.filter((rows) => String(rows[0]) === String(first[0])); // often one sheet for each year
    table = { name: file.name, rows: [first[0], ...alike.flatMap((rows) => rows.slice(1))], columns: guess(first[0]), monthFirst: false, joined: alike.length, others: sheets.filter((rows) => rows.length > 8 && !alike.includes(rows)).length };
  } catch (error) {
    console.warn(error);
    return say(t.errorFile, true);
  }
  month = share = $("share").value = "";
  one = null;
  update();
  $(data ? "result" : "columns").scrollIntoView({ block: "start" });
}

function update() {
  data = null;
  say("");
  if (!table) data = example(t.names.split(";"));
  else {
    try {
      data = toSeries(table.rows, table.columns, table.monthFirst);
      say([table.joined > 1 ? fill(t.joined, { n: number(table.joined) }) : "", table.others ? fill(t.others, { n: number(table.others) }) : "", data.costOfRow ? t.costOfRow : "", data.totals.length ? fill(t.totals, { names: data.totals.slice(0, 5).join(", ") }) : ""].filter(Boolean).join(" "));
    } catch (error) {
      const known = { columns: t.errorColumns, weeks: t.errorWeeks, months: t.errorMonths }[error.message];
      if (!known) console.warn(error);
      say(known ?? t.errorFile, true);
    }
  }
  all = data ? data.series.flatMap(changes) : [];
  if (all.length && !inGroup(direction).length) direction = direction === "rises" ? "cuts" : "rises";
  draw();
}

const inGroup = (group) => all.filter((c) => (c.after > c.before) === (group === "rises") && (!month || monthOf(c) === month));
const monthOf = (c) => new Date(data.weeks[c.at] * 864e5).toISOString().slice(0, 7);

function say(text, bad = false) {
  $("status").textContent = text;
  $("status").className = bad ? "bad" : "";
}

// ---- drawing ----
function draw() {
  document.documentElement.lang = language;
  document.title = t.tab;
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
  $("language").ariaLabel = t.language;
  $("sample").hidden = Boolean(table);
  $("loaded").hidden = !table || !data;
  if (table && data) $("loaded").firstChild.textContent = `${fill(t.loaded, { name: table.name, rows: number(data.rows), products: number(new Set(data.series.map((s) => s.product)).size), weeks: number(data.weeks.length) })}${data.bad ? `. ${fill(t.bad, { n: number(data.bad) })}` : ""}`;
  drawColumns();
  for (const id of ["choice", "result", "each", "left"]) $(id).hidden = !data;
  if (data) drawResult();
}

function drawColumns() {
  $("columns").hidden = !table;
  if (!table) return;
  $("fields").replaceChildren(...KINDS.map((kind) => el("label", { textContent: t[kind] }, el("select", {
    id: `column-${kind}`, translate: false,
    onchange: (e) => { if (e.target.value === "") delete table.columns[kind]; else table.columns[kind] = Number(e.target.value); update(); $(`column-${kind}`).focus(); },
  }, new Option(t.none, "", false, table.columns[kind] === undefined), ...table.rows[0].map((name, i) => new Option(name || `${i + 1}`, i, false, table.columns[kind] === i))))));
  if (ambiguous(table.rows.slice(1).map((row) => row[table.columns.week]))) $("fields").append(el("label", { className: "tick" }, el("input", { id: "month-first", type: "checkbox", checked: table.monthFirst, onchange: (e) => { table.monthFirst = e.target.checked; update(); $("month-first").focus(); } }), t.monthFirst));
}

let answer = null;
function drawResult() {
  const months = [...new Set(all.map(monthOf))].sort();
  $("directions").replaceChildren(...["rises", "cuts"].map((group) => el("button", {
    type: "button", ariaPressed: String(group === direction), onclick: () => { direction = group; one = null; drawResult(); $("directions").children[group === "rises" ? 0 : 1].focus(); },
  }, `${t[group]} `, el("b", { textContent: number(inGroup(group).length) }))));
  $("month").replaceChildren(new Option(t.always, ""), ...months.map((m) => new Option(day(Date.parse(m) / 864e5, { month: "long", year: "numeric" }), m, false, m === month)));
  const group = inGroup(direction), hasCost = data.series.some((s) => s.cost(0, data.weeks.length) >= 0);
  $("costs").hidden = hasCost;
  const cost = share === "" ? null : Number(share) / 100;
  for (const c of all) if (!hasCost) c.cost = cost;
  answer = group.length ? judge(group, data.series) : null;
  const none = !all.length ? t.noChanges : !group.length ? t.noGroup : !answer.units ? answer.peers >= FEWEST ? t.nothingToJudge : fill(t.tooFew, { n: number(answer.peers), least: number(FEWEST) }) : "";
  $("nothing").textContent = none;
  $("nothing").hidden = !none;
  for (const id of ["answer", "each"]) $(id).hidden = Boolean(none);
  if (!none) { drawReceipt(); drawEach(); }
  drawLeft(group);
}

function drawReceipt() {
  const { used, units, revenue, profit, peers } = answer, main = profit ?? revenue, [low, high] = range(main);
  const verdict = low > 0 ? (profit ? t.up : t.upRevenue) : high < 0 ? (profit ? t.down : t.downRevenue) : t.unclear;
  const move = used.reduce((sum, c) => sum + c.expected * c.change.after, 0) / used.reduce((sum, c) => sum + c.expected * c.change.before, 0) - 1;
  $("verdict").textContent = verdict;
  $("answer").dataset.verdict = low > 0 ? "up" : high < 0 ? "down" : "unclear";
  $("advice").textContent = low > 0 || high < 0 ? "" : t.unclearText;
  const products = new Set(used.map((c) => c.change.series.product)).size;
  $("basis").textContent = fill(products === 1 ? t.basisOne : t.basis, { n: number(products), move: percent(move), peers: number(peers) });
  const row = (name, r) => {
    const parts = shares(r), show = parts ? percent : signed, [from, to] = parts ?? range(r); // a loss at the old prices: money instead of percent
    return el("tr", {}, el("th", { scope: "row", textContent: name }), ...[r.with, r.without].map((x) => el("td", { translate: false, textContent: number(x) })),
      el("td", {}, el("strong", { textContent: show(parts ? r.with / r.without - 1 : r.with - r.without) }), el("small", { textContent: fill(t.surely, { from: show(from), to: show(to) }) })));
  };
  $("lines").replaceChildren(row(t.units, units), row(t.revenue, revenue), ...(profit ? [row(t.profit, profit)] : []));
  let even = "";
  if (profit) {
    const each = (side) => used.reduce((sum, c) => sum + c.expected * (c.change[side] - c.cost), 0), room = each("before") / each("after") - 1;
    if (each("before") > 0 && each("after") > 0) even = fill(room < 0 ? t.even : t.evenCut, { share: percent(Math.abs(room), "never") });
  }
  $("even").textContent = profit ? even : $("costs").hidden ? t.costGap : t.costAsk;
  drawDots(main, profit ? t.dotsProfit : t.dotsRevenue);
}

/** 50 of the 1,000 tries, evenly spread, piled up like a histogram. */
function drawDots(main, what) {
  const tries = Array.from({ length: 50 }, (_, i) => main.with - main.times[Math.round(((i + 0.5) / 50) * (main.times.length - 1))]).sort((x, y) => x - y);
  const from = Math.min(0, tries[0]), to = Math.max(0, tries.at(-1)), up = tries.filter((v) => v > 0).length;
  let size = 24, wide, x, piles, top;
  do { // smaller dots, if a pile gets too high
    size -= 4;
    wide = ($("dots").clientWidth || 600) - size;
    x = (value) => size / 2 + ((value - from) / (to - from || 1)) * (wide - size);
    piles = new Map();
    for (const value of tries) {
      const bin = Math.floor(Math.min(wide - size, x(value) - size / 2) / size);
      piles.set(bin, [...(piles.get(bin) ?? []), value]);
    }
    top = Math.max(...[...piles.values()].map((pile) => pile.length)) * size + 34;
  } while (top > 340 && size > 8);
  $("dots").replaceChildren(svg("svg", { viewBox: `0 0 ${wide + size} ${top + 30}`, role: "img", "aria-label": fill(t.dotsText, { n: up, what }) },
    ...[...piles].flatMap(([bin, pile]) => pile.map((value, i) => svg("circle", { cx: size + bin * size, cy: top - size / 2 - i * size, r: size / 2 - 1.5, class: value > 0 ? "good" : "poor" }))),
    svg("line", { x1: 0, x2: wide + size, y1: top, y2: top, class: "axis" }),
    svg("line", { x1: x(0) + size / 2, x2: x(0) + size / 2, y1: 18, y2: top + 6, class: "zero" }),
    svg("text", { x: Math.min(wide - 40, Math.max(50, x(0) + size / 2)), y: 13, "text-anchor": "middle" }, t.noChange),
    ...[from, to].filter((v) => Math.abs(x(v) - x(0)) > 90).map((v) => svg("text", { x: v === from ? 0 : wide + size, y: top + 22, "text-anchor": v === from ? "start" : "end" }, signed(v))),
    svg("text", { x: (wide + size) / 2, y: top + 22, "text-anchor": "middle" }, fill(t.dotsAxis, { what }))));
  $("dotsText").textContent = fill(t.dotsText, { n: up, what });
}

const MANY = 60;
const nameOf = (c) => [c.series.product, c.series.store].filter(Boolean).join(", ");
function drawEach() {
  const list = [...answer.used].sort((a, b) => b.is * b.change.after - a.is * a.change.after);
  one = list.find((c) => c.change === one?.change) ?? list[0];
  $("rail").replaceChildren(...list.slice(0, MANY).map((c) => {
    const ticket = el("button", { type: "button", className: "ticket", onclick: () => { one = c; drawEach(); $("rail").querySelector("[aria-current]").focus({ preventScroll: true }); } },
      el("span", { translate: false, textContent: nameOf(c.change) }), el("s", { textContent: number(c.change.before, 2) }), el("b", { textContent: number(c.change.after, 2) }), el("small", { textContent: `${t.unitsShort} ${percent(c.is / c.expected - 1)}` }));
    if (c === one) ticket.ariaCurrent = "true";
    return ticket;
  }));
  $("more").textContent = list.length > MANY ? fill(t.more, { n: number(list.length - MANY) }) : "";
  drawChart();
}

function drawChart() {
  const { change: c, is, was, expected } = one, { series } = c, alone = judge([c], data.series), wide = $("chart").clientWidth || 720, high = Math.min(320, 160 + wide / 6), left = 52, foot = 26;
  const weeks = Array.from({ length: c.to - c.from }, (_, i) => c.from + i).filter((w) => series.units[w] >= 0);
  const [low, most] = alone.units ? bounds(alone.units) : [expected, expected], top = 1.08 * Math.max(most, ...weeks.map((w) => series.units[w]));
  const x = (w) => left + ((w - c.from + 0.5) / (c.to - c.from)) * (wide - left), y = (units) => high - foot - (units / top) * (high - foot - 8);
  const level = (units, from, to, name) => svg("line", { x1: x(from - 0.5), x2: x(to - 0.5), y1: y(units), y2: y(units), class: name });
  $("chartTitle").textContent = `${nameOf(c)}: ${number(c.before, 2)} → ${number(c.after, 2)}, ${day(data.weeks[c.at])}`;
  $("chart").replaceChildren(svg("svg", { viewBox: `0 0 ${wide} ${high}`, role: "img", "aria-label": `${t.units}, ${t.before}: ${number(was, 0)}, ${t.after}: ${number(is, 0)}, ${t.expected}: ${number(expected, 0)} (${number(low, 0)}–${number(most, 0)})` },
    ...[0, top / 2.16, top / 1.08].map((units) => svg("g", {}, svg("line", { x1: left, x2: wide, y1: y(units), y2: y(units), class: "grid" }), svg("text", { x: left - 8, y: y(units) + 4, "text-anchor": "end" }, number(units, 0)))),
    svg("rect", { x: x(c.at - 0.5), width: x(c.to - 0.5) - x(c.at - 0.5), y: y(most), height: Math.max(1, y(low) - y(most)), class: "maybe" }),
    level(was, c.from, c.at, "level"), level(is, c.at, c.to, "level"), level(expected, c.at, c.to, "expected"),
    svg("line", { x1: x(c.at - 0.5), x2: x(c.at - 0.5), y1: 0, y2: high - foot, class: "zero" }),
    ...weeks.map((w) => svg("circle", { cx: x(w), cy: y(series.units[w]), r: 4.5, class: atPrice(series, w, w < c.at ? c.before : c.after) ? "week" : "week out" })),
    ...[[c.from, "start"], [c.at, "middle"], [c.to - 1, "end"]].map(([w, anchor]) => svg("text", { x: anchor === "middle" ? x(w - 0.5) : anchor === "start" ? left : wide, y: high - 6, "text-anchor": anchor }, day(data.weeks[w], { day: "numeric", month: "short" })))));
}

function drawLeft(group) {
  const odd = answer?.odd ?? [], few = answer ? group.length - answer.used.length - odd.length : 0, names = odd.slice(0, 12).map((c) => nameOf(c)).join("; ");
  $("left").hidden = !odd.length && !few;
  $("odd").replaceChildren(...(odd.length ? [`${fill(t.leftOdd, { n: number(odd.length) })} `, el("span", { translate: false, textContent: `${names}${odd.length > 12 ? "; …" : ""}` })] : []));
  $("few").textContent = few ? fill(t.leftFew, { n: number(few) }) : "";
}

/** If something breaks, the old answer must not stay under the name of the new table. */
function broken() {
  for (const id of ["loaded", "choice", "result", "each", "left"]) $(id).hidden = true;
  say(t.errorFile, true);
}
addEventListener("error", broken);
addEventListener("unhandledrejection", broken);

/** The price changes that were judged, as a table. */
function save() {
  const head = ["product", "store", "week", "old_price", "new_price", "units_per_week_before", "units_per_week_after", "units_expected_at_old_price", "products_compared_with"];
  const comma = (1.5).toLocaleString(language).includes(","), sign = comma ? ";" : ","; // as a spreadsheet in this language expects it
  const cell = (x) => { const text = typeof x === "number" ? String(Math.round(x * 1000) / 1000).replace(".", comma ? "," : ".") : String(x); return `"${(typeof x === "string" && /^[\s=+\-@＝＋－＠]/.test(x) ? `'${text}` : text).replaceAll('"', '""')}"`; }; // a spreadsheet must not take a name for a formula
  const rows = answer.used.map((c) => [c.change.series.product, c.change.series.store, new Date(data.weeks[c.change.at] * 864e5).toISOString().slice(0, 10), c.change.before, c.change.after, c.was, c.is, c.expected, c.peers.products.length]);
  const link = el("a", { href: URL.createObjectURL(new Blob(["\ufeff", [head, ...rows].map((row) => row.map(cell).join(sign)).join("\r\n"), "\r\n"], { type: "text/csv" })), download: "price-changes.csv" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// ---- controls ----
$("language").replaceChildren(...Object.entries(LANGUAGES).map(([code, name]) => new Option(name, code, false, code === language)));
$("language").onchange = (e) => {
  language = e.target.value;
  t = WORDS[language];
  try { localStorage.setItem("did-the-price-work language", language); } catch { /* the choice lasts as long as the page */ }
  one = null;
  update();
};
$("file").onchange = (e) => { if (e.target.files[0]) open(e.target.files[0]); e.target.value = ""; };
$("month").onchange = (e) => { month = e.target.value; one = null; drawResult(); };
let typing;
$("share").oninput = (e) => { share = e.target.value; clearTimeout(typing); typing = setTimeout(drawResult, 300); }; // a large table takes a second or two
$("save").onclick = save;
$("loaded").lastChild.onclick = () => { table = one = null; month = share = $("share").value = ""; update(); $("file").focus(); };
let width = innerWidth;
addEventListener("resize", () => { if (width !== (width = innerWidth) && answer?.units) { drawReceipt(); drawChart(); } });
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]); });
addEventListener("paste", (e) => {
  const text = e.clipboardData.getData("text");
  if (!e.target.closest?.("input") && text.includes("\n")) open(new File([text], t.clipboard));
});
update();
$("old")?.remove(); // a page that was saved in the browser has none
