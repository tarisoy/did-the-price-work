// Opens the finished page in Chrome, if there is one, and uses it. Without Chrome this test is skipped.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const chrome = [process.env.CHROME, "google-chrome", "google-chrome-stable", "chromium"].filter(Boolean).find((name) => {
  try { return execFileSync(name, ["--version"]); } catch { return false; }
});

/** Runs in the page. */
async function use() {
  const $ = (id) => document.getElementById(id), seen = {}, read = (id) => $(id).textContent;
  const until = async (test) => { for (let i = 0; i < 5000 && !test(); i++) await new Promise((done) => setTimeout(done, 100)); }; // the clock of this Chrome runs ahead
  const drop = (name, text) => {
    const list = new DataTransfer();
    list.items.add(new File([text], name));
    dispatchEvent(new DragEvent("drop", { dataTransfer: list, cancelable: true }));
  };
  const set = (node, value, event = "change") => { node.value = value; node.dispatchEvent(new Event(event)); };
  /** 30 products over 40 weeks; the first 12 cost 10% more from week 20 on and sell as much as before. */
  const table = (weeks = 40, step = 7, after = 1, first = "<img src=x onerror=document.title='bad'>") => ["week,product,units,price", ...Array.from({ length: 30 * weeks }, (_, i) => {
    const t = i % weeks, p = Math.floor(i / weeks), name = p ? `p${p}` : first;
    return `${new Date(Date.UTC(2026, 0, 5) + t * step * 864e5).toISOString().slice(0, 10)},${name},${Math.round((50 + 7 * p) * (1 + 0.1 * Math.sin(t * p)) * (t >= 20 ? (p < 12 ? after : 1) * (1 + 0.01 * (p % 9)) : 1))},${p < 12 && t >= 20 ? 2.2 : 2}`;
  })].join("\n");

  seen.example = [read("verdict"), $("directions").textContent, $("sample").hidden, $("dots").querySelectorAll("circle").length];
  set($("language"), "tr");
  seen.turkish = [document.documentElement.lang, read("verdict")];
  set($("language"), "en");
  $("directions").children[1].click();
  seen.cuts = [$("directions").children[1].ariaPressed, $("rail").children.length];

  drop("sales.csv", table());
  await until(() => !$("loaded").hidden);
  seen.revenue = [read("loaded"), read("verdict"), $("lines").children.length, $("costs").hidden];
  set($("share"), "70", "input");
  await until(() => $("lines").children.length === 3);
  seen.profit = [read("verdict"), $("lines").children.length, read("even")];
  drop("sales.csv", `Sales of the year\n\n${table()}`); // the same with a title
  await until(() => read("verdict") === "Revenue went up");
  seen.again = $("share").value;
  seen.markup = [document.querySelectorAll("#rail img, #chartBox img").length, document.title];
  $("rail").children[3].click();
  seen.ticket = [$("rail").querySelectorAll("[aria-current]").length, $("chart").querySelectorAll("circle").length, read("chartTitle").endsWith("2.00 → 2.20, May 25, 2026")];
  set($("month"), "2026-05");
  seen.month = [$("month").options.length, $("rail").children.length];
  let saved = null;
  URL.createObjectURL = (blob) => { saved = blob; return "blob:x"; };
  HTMLAnchorElement.prototype.click = () => {};
  $("save").click();
  seen.saved = (await saved.text()).split("\r\n").length;
  set($("column-price"), "");
  seen.columns = [read("status"), $("result").hidden];

  drop("months.csv", table(30, 30));
  await until(() => read("status").startsWith("These are months"));
  drop("notes.txt", "hello");
  await until(() => read("status").startsWith("This file"));
  seen.bad = $("status").className;
  $("loaded").lastChild.onclick();
  seen.removed = [$("sample").hidden, $("columns").hidden, read("status")];
  const clipboardData = new DataTransfer();
  clipboardData.setData("text", table().replaceAll(",", "\t"));
  dispatchEvent(new ClipboardEvent("paste", { clipboardData }));
  await until(() => !$("loaded").hidden);
  seen.pasted = read("loaded").startsWith("Pasted cells: 1,200 rows");
  /** Profit at a cost of 70% of the old price, if the raised products sell `after` times as much. */
  const verdict = async (after) => {
    $("loaded").lastChild.onclick();
    drop("sales.csv", table(40, 7, after, "=1+1"));
    await until(() => !$("loaded").hidden);
    set($("share"), "70", "input");
    await until(() => $("lines").children.length === 3);
    return [read("verdict"), $("answer").dataset.verdict];
  };
  seen.down = await verdict(0.5);
  seen.unclear = await verdict(0.76);
  $("save").click();
  seen.formula = (await saved.text()).includes(`"'=1+1"`);
  set($("language"), "tr");
  seen.kept = localStorage.getItem("did-the-price-work language");
  dispatchEvent(new Event("error"));
  seen.broken = [$("loaded").hidden, $("result").hidden, $("status").className];
  document.body.replaceChildren(Object.assign(document.createElement("pre"), { textContent: `RESULT${JSON.stringify(seen)}END` }));
}

test("the page in a browser", { skip: chrome ? false : "no Chrome" }, () => {
  const folder = mkdtempSync(join(tmpdir(), "did-the-price-work-")), file = join(folder, "page.html");
  writeFileSync(file, readFileSync(new URL("../index.html", import.meta.url), "utf8").replace(/'sha256-[^']+'/, "'unsafe-inline'").replace("</body>", () => `<script>(${use})().catch((e) => { document.body.textContent = "RESULT" + JSON.stringify({ error: String(e.stack) }) + "END"; });</script></body>`));
  const dom = execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-background-networking", "--disable-component-update", "--lang=en-US", `--user-data-dir=${folder}`, "--virtual-time-budget=2000000", "--dump-dom", `file://${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1e8 });
  const seen = JSON.parse(dom.match(/RESULT(\{.*\})END/s)[1].replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&"));
  assert.deepEqual(seen, {
    example: ["Profit went up", "Price increases 14Price cuts 4", false, 50],
    turkish: ["tr", "Kâr arttı"],
    cuts: ["true", 4],
    revenue: ["sales.csv: 1,200 rows, 30 products, 40 weeks Remove", "Revenue went up", 2, false],
    profit: ["Profit went up", 3, "Profit falls only if units drop by more than about 25%."],
    markup: [0, "Did your price increase work? | did-the-price-work"],
    ticket: [1, 26, true],
    month: [2, 12],
    saved: 14,
    columns: ["Choose the columns for the week, the product, the units, and the price or the revenue. The table needs one row for each product and week, not one column for each week.", true],
    bad: "bad",
    removed: [false, true, ""],
    again: "",
    pasted: true,
    down: ["Profit went down", "down"],
    unclear: ["Cannot tell yet", "unclear"],
    formula: true,
    kept: "tr",
    broken: [true, true, "bad"],
  });
});
