import assert from "node:assert/strict";
import { test } from "node:test";
import { days, guess, numbers, readCsv, toSeries } from "../src/table.js";
import { readXlsx } from "../src/xlsx.js";

test("tables from different programs", () => {
  assert.deepEqual(readCsv('\ufeffweek;product;units\r\n2026-W01;"Milk; ""fresh""";1,5\r\n\r\n'), [["week", "product", "units"], ["2026-W01", 'Milk; "fresh"', "1,5"]]);
  assert.deepEqual(readCsv("sep=,\na,b\n1,\"two\nlines\""), [["a", "b"], ["1", "two\nlines"]]);
  assert.deepEqual(readCsv("a\tb, c\n1\t2, 3"), [["a", "b, c"], ["1", "2, 3"]]);
});

test("columns by their names", () => {
  const kinds = (...header) => Object.fromEntries(Object.entries(guess(header)).map(([kind, i]) => [kind, header[i]]));
  assert.deepEqual(kinds("Hafta", "Ürün", "Mağaza", "Satış adedi", "Birim fiyat", "Birim maliyet"), { cost: "Birim maliyet", week: "Hafta", store: "Mağaza", units: "Satış adedi", price: "Birim fiyat", product: "Ürün" });
  assert.deepEqual(kinds("Week ending", "SKU", "Product name", "Units sold", "Net sales"), { week: "Week ending", units: "Units sold", revenue: "Net sales", product: "Product name" });
  assert.deepEqual(kinds("Datum", "Artikel", "Filiale", "Menge", "Umsatz"), { week: "Datum", store: "Filiale", units: "Menge", revenue: "Umsatz", product: "Artikel" });
  assert.deepEqual(kinds("date", "item_id", "sales", "sell_price"), { week: "date", price: "sell_price", product: "item_id", units: "sales" });
  assert.deepEqual(kinds("TARİH", "ÜRÜN ADI", "MİKTAR", "TUTAR"), { week: "TARİH", units: "MİKTAR", revenue: "TUTAR", product: "ÜRÜN ADI" });
});

test("numbers: the column decides what the comma means", () => {
  const read = (...cells) => cells.map(numbers(cells));
  assert.deepEqual(read("1,234", "56"), [1234, 56]);
  assert.deepEqual(read("1,234", "2,5"), [1.234, 2.5]);
  assert.deepEqual(read("1.234,50", "2", "3.000"), [1234.5, 2, 3000]);
  assert.deepEqual(read("€ 3.20", "1 234.5", "(12.00)"), [3.2, 1234.5, -12]);
  assert.deepEqual(read("0,750"), [0.75]);
  assert.deepEqual(read("", "n/a", undefined), [NaN, NaN, NaN]);
});

test("dates in many forms", () => {
  const read = (...cells) => cells.map(days(cells)).map((d) => (Number.isFinite(d) ? new Date(d * 864e5).toISOString().slice(0, 10) : null));
  for (const date of ["2026-01-05", "05.01.2026", "2026/1/5", "20260105", "2026-W02", "202602", "46027", "2026-01-05 00:00:00", "Jan 5, 2026", "5/1/26"]) assert.deepEqual(read(date), ["2026-01-05"], date);
  assert.deepEqual(read("01/05/2026", "01/19/2026"), ["2026-01-05", "2026-01-19"]);
  assert.deepEqual(read("x", "", "45/45/2026"), [null, null, null]);
  assert.equal(days(["03/04/2026"], true)("03/04/2026") < days(["03/04/2026"])("03/04/2026"), true);
});

const table = (weeks, step = 7, row = (i) => ["milk", "", 10 + i, 2]) => [["week", "product", "store", "units", "price"], ...Array.from({ length: weeks }, (_, i) => [new Date(Date.UTC(2026, 0, 5) + i * step * 864e5).toISOString().slice(0, 10), ...row(i)])];
const all = { week: 0, product: 1, store: 2, units: 3, price: 4 };

test("weeks become a series", () => {
  const rows = table(10);
  rows.splice(4, 1); // a week is missing
  rows.push([...rows[1].slice(0, 3), 30, 4], ["2026-01-05", "", "", 1, 1], ["?", "milk", "", 1, 1]); // a second row for the first week, two that cannot be read
  const { series, weeks, bad } = toSeries(rows, all);
  assert.deepEqual([series.length, weeks.length, bad, series[0].units[0], series[0].price[0]], [1, 10, 2, 40, 3.5]);
  assert.ok(Number.isNaN(series[0].units[3]) && Number.isNaN(series[0].price[3]));
});

test("days become weeks, months are refused", () => {
  const { series } = toSeries(table(73, 1, () => ["milk", "", 2, 1]), all);
  assert.deepEqual(series[0].units, Array(10).fill(14)); // the last three days are not a week
  for (const [rows, columns, message] of [[table(30, 30), all, "months"], [table(8), all, "weeks"], [table(20), { week: 0 }, "columns"]]) assert.throws(() => toSeries(rows, columns), { message });
});

test("revenue instead of a price, costs, a week without a sale", () => {
  const rows = [["week", "product", "units", "revenue", "cost"], ...table(10).slice(1).map((r, i) => [r[0], "milk", i === 5 ? 0 : 10, i === 5 ? 0 : 25, 1 + (i > 7)])];
  const { series: [milk] } = toSeries(rows, guess(rows[0]));
  assert.deepEqual([milk.price[0], milk.units[5], Number.isNaN(milk.price[5]), milk.cost(0, 5), milk.cost(8, 10)], [2.5, 0, true, 1, 2]);
});

/** A zip with files that are not packed. */
function zip(files) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const path = Buffer.from(name), data = Buffer.from(text), head = Buffer.alloc(30), item = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(path.length, 26);
    item.writeUInt32LE(0x02014b50, 0); item.writeUInt32LE(data.length, 20); item.writeUInt32LE(data.length, 24); item.writeUInt16LE(path.length, 28); item.writeUInt32LE(at, 42);
    parts.push(head, path, data); list.push(item, path); at += 30 + path.length + data.length;
  }
  const end = Buffer.alloc(22), size = list.reduce((sum, b) => sum + b.length, 0);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return new Blob([...parts, ...list, end]);
}

test("Excel: shared texts, dates, gaps, the longest sheet", async () => {
  const blob = zip({
    "xl/workbook.xml": "<workbook/>",
    "xl/sharedStrings.xml": '<sst><si><t>week</t></si><si><r><t>Milk </t></r><r><t xml:space="preserve">&amp; more</t></r></si></sst>',
    "xl/styles.xml": '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="0.00 &quot;kg&quot;"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1"/></row></sheetData></worksheet>',
    "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>price</t></is></c></row><row r="2"><c r="A2" s="1"><v>46027</v></c><c r="B2" t="s"><v>1</v></c><c r="C2" s="2"><v>2.5</v></c></row></sheetData></worksheet>',
  });
  assert.deepEqual(await readXlsx(blob), [["week", "", "price"], ["2026-01-05", "Milk & more", "2.5"]]);
});
