# Progress

## 2026-12-27: first version

- Idea: elasticity calculators ask for two prices and two quantities, and nobody asks what would have happened anyway. The tools that do, such as CausalImpact, need R and one series at a time.
- `src/effect.js`: finds the price changes, compares, says how sure that is. `src/table.js`, `src/xlsx.js`, `src/zip.js`: read the table. `src/example.js`: the invented supermarket. `src/app.js`, `src/page.html`: the page. English and Turkish.
- Measured, see `accuracy.md`. The first idea, "it will guess better than before and after", turned out wrong on Walmart's data. What stayed is the honest range.

Known gaps:

- Tables with one column for each week are not read; only one row for each product and week.
- The products to compare with cannot be chosen on the page.
- `.xls` (the old format of Excel) and `.ods` are not read.
