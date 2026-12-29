// Just enough of the Excel format to read the cells of a sheet.
import { unzip } from "./zip.js";

const plain = (xml) => xml.replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
  .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&");
const texts = (xml) => plain([...xml.replace(/<(\w+:)?rPh\b.*?<\/(\w+:)?rPh>/gs, "").matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>(.*?)<\/(?:\w+:)?t>/gs)].map((m) => m[1]).join(""));

/** The sheets that are not empty, the longest first. A sheet is a list of rows, a row a list of texts and numbers: [["week", "units"], ["2026-01-05", 12.5]]. */
export async function readXlsx(blob) {
  const files = await unzip(blob), part = async (name) => (await files.find((f) => f.name === name)?.text()) ?? "";
  const shared = [...(await part("xl/sharedStrings.xml")).matchAll(/<(?:\w+:)?si>(.*?)<\/(?:\w+:)?si>/gs)].map((m) => texts(m[1]));
  // Excel keeps dates as numbers of days; only the format of the cell says that it is one.
  const styles = await part("xl/styles.xml"), own = new Map([...styles.matchAll(/<(?:\w+:)?numFmt [^>]*?>/g)].map(([x]) => [x.match(/numFmtId="(\d+)"/)?.[1], plain(x.match(/formatCode="([^"]*)"/)?.[1] ?? "")]));
  const isDate = [...(styles.match(/<(?:\w+:)?cellXfs.*?<\/(?:\w+:)?cellXfs>/s)?.[0] ?? "").matchAll(/<(?:\w+:)?xf [^>]*?numFmtId="(\d+)"/g)]
    .map(([, id]) => (id >= 14 && id <= 17) || id === "22" || /[dy]/i.test((own.get(id) ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")));
  const start = Date.UTC(...(/date1904="(1|true)"/.test(await part("xl/workbook.xml")) ? [1904, 0, 1] : [1899, 11, 30]));
  const sheets = [];
  for (const sheet of files.filter((f) => /^xl\/worksheets\/[^/]+\.xml$/.test(f.name))) {
    const rows = [...(await sheet.text()).matchAll(/<(?:\w+:)?row\b(?:[^>]*[^/>])?>(.*?)<\/(?:\w+:)?row>/gs)].map(([, row]) => {
      const cells = [];
      for (const [, about, inside = ""] of row.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>(.*?)<\/(?:\w+:)?c>)/gs)) {
        const is = (name) => about.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1], value = plain(inside.match(/<(?:\w+:)?v[^>]*>(.*?)<\/(?:\w+:)?v>/s)?.[1] ?? "");
        const column = [...(is("r")?.match(/^[A-Z]+/)?.[0] ?? "")].reduce((n, c) => 26 * n + c.charCodeAt(0) - 64, 0) - 1;
        const type = is("t") ?? "n", content = type === "s" ? shared[value] : type === "inlineStr" ? texts(inside) : type === "n" && value ? Number(value) : value;
        cells[column < 0 ? cells.length : column] = type === "n" && value && isDate[is("s") ?? 0] ? new Date(start + Math.round(value * 864e5)).toISOString().slice(0, 10) : content;
      }
      return Array.from(cells, (x) => x ?? "");
    }).filter((row) => row.some((x) => x !== ""));
    if (rows.length) sheets.push(rows);
  }
  return sheets.sort((x, y) => y.length - x.length);
}
