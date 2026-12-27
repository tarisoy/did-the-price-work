import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fill, firstLanguage, LANGUAGES, WORDS } from "../src/languages.js";

test("every language has the same texts with the same places for values", () => {
  const shape = (o) => Object.entries(o).map(([key, text]) => key + (text.match(/\{\w+\}/g) || []).sort());
  assert.deepEqual(Object.keys(LANGUAGES), Object.keys(WORDS));
  for (const [code, t] of Object.entries(WORDS)) {
    assert.deepEqual(shape(t), shape(WORDS.en), code);
    assert.ok(Object.values(t).every((text) => text.trim()), code);
    assert.equal(t.names.split(";").length, 40, code);
  }
  assert.equal(firstLanguage(["tr-TR", "en"]), "tr");
  assert.equal(firstLanguage(["xx"]), "en");
  assert.equal(fill("{n} of {all}", { n: 1, all: "2" }), "1 of 2");
});

test("the page uses only texts that exist and loads nothing", () => {
  const page = readFileSync(new URL("../src/page.html", import.meta.url), "utf8"), app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  for (const [, key] of [...page.matchAll(/data-t="(\w+)"/g), ...app.matchAll(/\bt\.(\w+)/g)]) assert.ok(key in WORDS.en, key);
  assert.doesNotMatch(page, /(?:src|href)="(?!https:\/\/github\.com)/);
  assert.ok(page.includes("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'\""));
  assert.doesNotMatch(app, /fetch\(|XMLHttpRequest|innerHTML/);
});
