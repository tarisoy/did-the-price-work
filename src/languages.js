import { en } from "./languages/en.js";
import { tr } from "./languages/tr.js";

export const LANGUAGES = { en: "English", tr: "Türkçe" };
export const WORDS = { en, tr };

/** The first of the browser's languages that the page speaks. */
export const firstLanguage = (wanted) => wanted.map((code) => code.slice(0, 2).toLowerCase()).find((code) => Object.hasOwn(WORDS, code)) ?? "en";

/** "{n} products" with {n: 3} */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
