import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { days, decode, guess, numbers, readCsv, toSeries } from "../src/table.js";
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
  assert.deepEqual(kinds("Tarih", "Stok Adı", "Alış Fiyatı", "Satış Fiyatı", "Miktar"), { cost: "Alış Fiyatı", week: "Tarih", price: "Satış Fiyatı", units: "Miktar", product: "Stok Adı" });
  assert.deepEqual(kinds("Tarih", "Stok Kodu", "Stok Miktarı", "Satış Miktarı", "Satış Tutarı"), { week: "Tarih", units: "Satış Miktarı", revenue: "Satış Tutarı", product: "Stok Kodu" });
  assert.deepEqual(kinds("Date", "Item", "Purchase price", "Selling price", "Units on hand", "Units sold"), { cost: "Purchase price", week: "Date", price: "Selling price", units: "Units sold", product: "Item" });
  assert.deepEqual(kinds("Date", "SKU", "Quantity", "Gross sales", "Net sales"), { week: "Date", units: "Quantity", revenue: "Net sales", product: "SKU" });
  assert.deepEqual(kinds("Week", "Product", "Unit price", "Sales"), { week: "Week", price: "Unit price", units: "Sales", product: "Product" });
  assert.deepEqual(kinds("TARİH", "ÜRÜN ADI", "MİKTAR", "TUTAR"), { week: "TARİH", units: "MİKTAR", revenue: "TUTAR", product: "ÜRÜN ADI" });
});

test("numbers: the column decides what the comma means", () => {
  const read = (...cells) => cells.map(numbers(cells));
  assert.deepEqual(read("1,234", "56"), [1234, 56]);
  assert.deepEqual(read("1,234", "2,5"), [1.234, 2.5]);
  assert.deepEqual(read("1.234,50", "2", "3.000"), [1234.5, 2, 3000]);
  assert.deepEqual(read("€ 3.20", "1 234.5", "(12.00)"), [3.2, 1234.5, -12]);
  assert.deepEqual(read("0,750"), [0.75]);
  assert.deepEqual(read("2.5", "3,20", "1,234"), [2.5, 3.2, 1234]);
  assert.deepEqual(read("2,00", 2.2, 1.125), [2, 2.2, 1.125]); // from Excel: one text among numbers
  assert.deepEqual(read("Rs. 120", "Rs. 1,250", "−3", "1e+05"), [120, 1250, -3, 100000]);
  assert.deepEqual(read("", "n/a", undefined), [NaN, NaN, NaN]);
});

test("dates in many forms", () => {
  const read = (...cells) => cells.map(days(cells)).map((d) => (Number.isFinite(d) ? new Date(d * 864e5).toISOString().slice(0, 10) : null));
  for (const date of ["2026-01-05", "05.01.2026", "2026/1/5", "20260105", "2026-W02", "46027", "2026-01-05 00:00:00", "Jan 5, 2026", "5/1/26"]) assert.deepEqual(read(date), ["2026-01-05"], date);
  assert.deepEqual(read("01/05/2026", "01/19/2026"), ["2026-01-05", "2026-01-19"]);
  assert.deepEqual(read("202602", "202614"), ["2026-01-05", "2026-03-30"]); // weeks, because there are more than 12
  assert.deepEqual(read("2026-02", "2026-12"), ["2026-02-01", "2026-12-01"]); // months
  assert.deepEqual(read("x", "", "45/45/2026", "Week 7", "Jul-26"), [null, null, null, null, null]);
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
  const mostly = table(60).map((r, i) => (i % 3 ? [`${i} Ocak 2026`, ...r.slice(1)] : r)); // two thirds of the dates cannot be read
  for (const [rows, columns, message] of [[table(30, 30), all, "months"], [table(8), all, "weeks"], [mostly, all, "weeks"], [table(20), { week: 0 }, "columns"]]) assert.throws(() => toSeries(rows, columns), { message });
});

test("revenue instead of a price, costs, a week without a sale", () => {
  const rows = [["week", "product", "units", "revenue", "cost"], ...table(10).slice(1).map((r, i) => [r[0], "milk", i === 5 ? 0 : 10, i === 5 ? 0 : 25, 1 + (i > 7)])];
  const { series: [milk] } = toSeries(rows, guess(rows[0]));
  assert.deepEqual([milk.price[0], milk.units[5], milk.price[5], milk.cost(0, 5), milk.cost(8, 10)], [2.5, 0, 2.5, 1, 2]); // the price of the week before
});

/** A zip, packed as Excel does it or not at all. */
function zip(files, packed = false) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const path = Buffer.from(name), plain = Buffer.from(text), data = packed ? deflateRawSync(plain) : plain, head = Buffer.alloc(30), item = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(path.length, 26);
    item.writeUInt32LE(0x02014b50, 0); item.writeUInt32LE(data.length, 20); item.writeUInt32LE(plain.length, 24); item.writeUInt16LE(packed ? 8 : 0, 10); item.writeUInt16LE(path.length, 28); item.writeUInt32LE(at, 42);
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
  assert.deepEqual(await readXlsx(blob), [[["week", "", "price"], ["2026-01-05", "Milk & more", 2.5]]]);
});

test("months written as 2026-01 are not weeks, and one wrong year does not make 400,000 weeks", () => {
  const dated = (weeks, date) => table(weeks).map((row, i) => (i ? [date(i), ...row.slice(1)] : row)), two = (i) => String(i).padStart(2, "0");
  for (const date of [(i) => `2026-${two(i)}`, (i) => `2026${two(i)}`]) assert.throws(() => toSeries(dated(12, date), all), { message: "months" });
  assert.equal(toSeries(dated(30, (i) => `2026-${two(i)}`), all).weeks.length, 30);
  assert.throws(() => toSeries(dated(30, (i) => `Week ${i}`), all), { message: "weeks" });
  const rows = table(20);
  rows[3][0] = "9999-12-31";
  rows[4][0] = "1900-01-01";
  const { weeks, bad } = toSeries(rows, all);
  assert.deepEqual([weeks.length, bad], [20, 2]);
});

test("the sold units and the product, not the stock and the group", () => {
  const found = guess(["Tarih", "Ürün Grubu", "Ürün Adı", "Stok Adedi", "Satış Adedi", "Liste Fiyatı", "Satış Fiyatı"]);
  assert.deepEqual([found.product, found.units, found.price], [2, 4, 6]);
});

test("Excel: packed files, its own date formats, 1904, reading help, the longest sheet first", async () => {
  const row = (r, cells) => `<row r="${r}">${cells}</row>`;
  const blob = zip({
    "xl/workbook.xml": '<workbook><workbookPr date1904="1"/></workbook>',
    "xl/sharedStrings.xml": "<sst><si><t>Milk</t><rPh><t>reading</t></rPh></si></sst>",
    "xl/styles.xml": '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    "xl/worksheets/sheet1.xml": `<worksheet><sheetData>${row(1, '<c r="A1" s="1"><v>44565</v></c><c r="B1" t="s"><v>0</v></c>')}${row(2, '<c r="A2"><v>1</v></c>')}</sheetData></worksheet>`,
    "xl/worksheets/sheet2.xml": `<worksheet><sheetData>${row(1, '<c r="A1"><v>2</v></c>')}</sheetData></worksheet>`,
  }, true);
  assert.deepEqual(await readXlsx(blob), [[["2026-01-05", "Milk"], [1]], [[2]]]);
});

test("returns and unreadable cells are left out, empty shelves are marked, an early week stays in its place", () => {
  const rows = table(12, 7, (i) => ["milk", "", i === 6 ? 0 : 20, 2]);
  rows[4][0] = "2026-01-25"; // a day before the usual Monday
  rows[12][0] = "2026-03-22"; // the last one, too
  rows.push(["2026-01-05", "milk", "", -3, 2], ["2026-01-05", "milk", "", "?", 2]);
  const { series: [milk], bad, weeks } = toSeries(rows, all);
  assert.deepEqual([bad, milk.units[0], milk.units[3], milk.empty[6], weeks.length, milk.units.length], [2, 20, 20, true, 12, 12]);
});

test("the last week of daily rows is dropped everywhere; a cost below zero is no cost", () => {
  const rows = [["week", "product", "units", "price", "cost"], ...table(73, 1).slice(1).map((r, i) => [r[0], "milk", 2, 2, i < 7 ? -1 : 1])];
  const { series: [milk] } = toSeries(rows, guess(rows[0]));
  assert.deepEqual([milk.units.length, milk.price.length, milk.costs.length, milk.cost(0, 1)], [10, 10, 10, NaN]);
});

test("six digits are a week only up to 53; the column settles day and month", () => {
  assert.ok(Number.isNaN(days(["202654"])("202654")));
  assert.equal(days(["19/01/2026"], true)("05/01/2026"), days(["2026-01-05"])("2026-01-05"));
});

test("the cost of all units in a row is not the cost of one", () => {
  const rows = (cost) => [["week", "product", "units", "price", "cost of goods"], ...table(20, 7, (i) => [i % 2 ? "milk" : "soap", 3 + 5 * (i % 7), i % 2 ? 2 : 5, cost(3 + 5 * (i % 7), i % 2 ? 1.2 : 4)]).slice(1)];
  for (const [cost, ofRow] of [[(units, one) => units * one, true], [(units, one) => one, false]]) {
    const { series: [soap, milk], costOfRow } = toSeries(rows(cost), { week: 0, product: 1, units: 2, price: 3, cost: 4 });
    assert.deepEqual([costOfRow, soap.cost(0, 20).toFixed(2), milk.cost(0, 20).toFixed(2)], [ofRow, "4.00", "1.20"]);
  }
});

test("a missing week between two sales is a week without a sale, if the table has no 0", () => {
  const rows = [...table(12), ...table(12, 7, (i) => ["salt", "", [0, 2, 1, 0, 0, 3, 1, 1, 2, 0, 1, 0][i], 1]).slice(1)];
  const salt = (list) => toSeries(list, all).series.find((s) => s.product === "salt");
  assert.deepEqual(salt(rows.filter((r) => r[3] !== 0)).units, [NaN, 2, 1, 0, 0, 3, 1, 1, 2, 0, 1, NaN]);
  assert.deepEqual(salt(rows.filter((r) => r[3] !== 0)).price.slice(1, 5), [1, 1, 1, 1]);
  assert.ok(Number.isNaN(salt(rows.filter((_, i) => i !== 14)).units[1])); // there are rows with 0, so nobody knows what a missing one means
});

test("a total that the export added is not one more product or store", () => {
  const units = (p, s, t) => (p === 3 ? [0, 1, 2] : [p]).flatMap((x) => (s === 2 ? [0, 1] : [s]).map((y) => 10 + 3 * x + y + ((t + x) % 3))).reduce((a, b) => a + b);
  const rows = table(12).flatMap((row, t) => (t ? ["milk", "soap", "tea", "Sum"].flatMap((product, p) => ["A", "B", "All"].map((store, s) => [row[0], product, store, units(p, s, t), 2])) : [row]));
  const { series, totals } = toSeries(rows, all);
  assert.deepEqual([series.map((s) => s.product + s.store), totals], [["milkA", "milkB", "soapA", "soapB", "teaA", "teaB"], ["Sum", "All"]]);
});

test("CSV as Excel writes it: the character set of Windows, a title above the table", () => {
  const text = "Ürün;Satış adedi;Göl/Gül", bytes = (list) => Uint8Array.from(list).buffer;
  assert.equal(decode(bytes([...text].map((c) => ({ ş: 0xfe, ı: 0xfd })[c] ?? c.charCodeAt(0)))), text);
  assert.equal(decode(new TextEncoder().encode(`\ufeff${text}`).buffer), text);
  assert.equal(decode(bytes([0xff, 0xfe, ...[...text].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])])), text);
  assert.deepEqual(readCsv("Sales, 2026\n\nweek;product;units\n1;milk;2,5\n"), [["Sales, 2026"], ["week", "product", "units"], ["1", "milk", "2,5"]]);
  assert.throws(() => readCsv('week,product,units\n1,"milk,2\n2,soap,3\n'), { message: "file" });
});

test("Excel: every sheet with rows, and 50,000 formatted empty rows in no time", async () => {
  const sheet = (n) => `<worksheet><sheetData>${'<row r="1"><c r="A1"><v>7</v></c></row>'.repeat(n)}<row r="9"><c r="A9" s="1"/></row>${'<row r="10" ht="20" customHeight="1"/>'.repeat(50000)}</sheetData></worksheet>`, start = performance.now();
  assert.deepEqual((await readXlsx(zip({ "xl/worksheets/sheet1.xml": sheet(0), "xl/worksheets/sheet2.xml": sheet(2), "xl/worksheets/sheet3.xml": sheet(3) }))).map((rows) => rows.length), [3, 2]);
  assert.ok(performance.now() - start < 3000);
});
