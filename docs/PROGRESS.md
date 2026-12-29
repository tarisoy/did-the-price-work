# Progress

## 2026-12-29: six reviews

Six reviewers looked at accuracy, texts, code, safety, use and value. What changed:

- **Wrong answers from ordinary tables.** A cost for all units of a row was read as the cost of one unit. Rows with totals counted as products. One cell with "2,00" as text turned every 2.2 of an Excel sheet into 22. Months written as 2026-07 passed as weeks. The stock or the purchase price was taken for the units or the price. Other sheets were left out without a word; now sheets with the same columns are read together.
- **The method.** The luck now comes from products that sell about as much: before, best sellers looked 13% worse than they were. The range in percent is the one that was measured. Weeks without a sale count even if the table has no row for them. Two steps with 8 weeks between them are found, and tables with revenue instead of prices work. Measured again, also for single stores and for products that were not chosen by chance.
- **Reading.** CSV files as Excel writes them outside of the English-speaking world, and a title above the table.
- **The page.** What to do after "Cannot tell yet", the old prices on phones, printing on one page, a list that a Turkish or German spreadsheet opens, no old answer under a new file, seven times faster with large tables.

## 2026-12-27: first version

- Idea: elasticity calculators ask for two prices and two quantities, and nobody asks what would have happened anyway. The tools that do, such as CausalImpact, need R and one series at a time.
- `src/effect.js`: finds the price changes, compares, says how sure that is. `src/table.js`, `src/xlsx.js`, `src/zip.js`: read the table. `src/example.js`: the invented supermarket. `src/app.js`, `src/page.html`: the page. English and Turkish.
- Measured, see `accuracy.md`. The first idea, "it will guess better than before and after", turned out wrong on Walmart's data. What stayed is the honest range.

Known gaps:

- Tables with one column for each week are not read; only one row for each product and week.
- The products to compare with cannot be chosen on the page.
- `.xls` (the old format of Excel) and `.ods` are not read.
