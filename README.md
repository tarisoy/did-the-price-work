# did-the-price-work

**[Open the page](https://tarisoy.github.io/did-the-price-work/)**

You changed prices, and sales moved. How much of that was the price? Drop your weekly sales into one page. It compares the products whose price changed with those whose price stayed the same, says whether profit went up, and tells you when the answer is only luck.

![The page with its example, an invented supermarket: a receipt that says "Profit went up", 50 dots that show how sure that is, and yellow price tickets for each product](docs/page.png)

"We raised prices in March and sold 9% less" does not say what the price did. Maybe everything sold less after March. Maybe the sales of these products jump by 9% all the time. This page looks at both.

[Türkçe](README.tr.md)

## How to use it

1. [Open the page](https://tarisoy.github.io/did-the-price-work/), or download [`index.html`](index.html) and open it without internet.
2. Drop a `.csv` or `.xlsx` with one row for each product and week, or copy the cells in your spreadsheet and paste them. Columns: **week or date, product, units, and price or revenue**. Better still with the **unit cost**, and with the **store** if prices differ between stores.
3. Look at whether the page understood the columns, and read the receipt.

It finds the price changes by itself. A table with days is added up to weeks. It needs at least 9 weeks, and at the time of each change at least 8 products whose price stayed the same.

Your table never leaves the browser. There is no server and no account, and nothing in the code of the page sends it. Its `Content-Security-Policy` runs no script but the page's own and blocks requests, forms, images and frames that would go to another server. The browser keeps only the language, if you choose one.

## What it does

For each lasting price change it compares the units per week in up to 13 weeks before and after. Weeks with an offer or without stock are left out. What would have been sold at the old price is the number before the change, moved by what happened at the same time to the products whose price stayed the same.

How far off can that be? The page does the same calculation 1,000 times with the luck of products whose price did *not* change. If that luck alone could explain the result, the receipt says "Cannot tell yet". It says "went up" or "went down" only if 95 of 100 tries lie on that side.

It also shows the drop in units at which a price increase stops paying: with a unit cost of 70% of the old price, a 10% increase still pays if you sell up to 25% less.

## How well does it work?

Tried on real supermarket sales with invented price changes, so that the right answer is known. Units and prices come from Walmart; the products were not used while the method was being made. In each of about 1,000 trials, some products get a price 10% higher on paper, while their sales stay as they were, or fall by a known share.

| Products that changed | What really happened | Page: right | Page: "cannot tell" | Page: wrong | Plain before and after: wrong |
|---|---|---|---|---|---|
| 1 | units the same, profit up | 23% | 77% | 0.7% | 10% |
| 5 | units the same, profit up | 46% | 54% | 0.1% | 2.5% |
| 20 | units the same, profit up | 79% | 22% | 0% | 0.3% |
| 5 | units −10%, profit up | 22% | 78% | 0.2% | 10% |
| 20 | units −10%, profit up | 48% | 53% | 0% | 3.9% |
| 5 | units −35%, profit down | 18% | 81% | 0.5% | 12% |
| 20 | units −35%, profit down | 43% | 57% | 0.2% | 8.1% |

The true change in units was inside the range that the page shows in 92% to 98% of the trials; it should be 95%.

**What this means:**

- When it gives an answer, the answer is almost always right. But it often gives none, and for one product alone it nearly always gives none. That is the state of the data, not caution: the sales of one product can jump by half in 13 weeks without any reason.
- **Its best guess is no better than plain before and after.** On this data both were off by about 6% with 20 products. What the page adds is how far off the guess can be.

Details, the data, and what was not measured: [docs/accuracy.md](docs/accuracy.md).

## What it cannot know

- Whether something else happened to just these products at the same time: an advert, a better shelf, a rival who changed prices too. Prices are not changed by chance. If you raised them where sales were growing anyway, the page takes that growth for the price.
- Whether customers moved from one of your products to another. If they moved to the products that it compares with, a price increase looks worse than it was for the shop.
- What happens later than 13 weeks after the change.

If you can choose, let chance decide which half of the products or stores gets the new price. Then the first point is gone, and the page reads the result in the same way.

## Similar work

- [CausalImpact](https://github.com/google/CausalImpact) by Google (R) answers the same kind of question for one series at a time, for an advert for example, with a stronger model. It needs R and someone who chooses the series to compare with.
- Calculators for price elasticity on the web take two prices and two quantities. They do not ask what would have happened anyway.

## Work on it

Node 22 or newer, no dependencies.

```
npm test
npm run build
```

`npm run build` puts `src/` and `fonts/` into `index.html`. One test opens that file in Chrome and is skipped if there is none. If your table is not read, please open an issue with the names of the columns and an invented row, never with your sales. Another language is one file in [`src/languages`](src/languages).

MIT license. The fonts are [Anton](https://github.com/googlefonts/AntonFont) and a part of [Source Sans 3](https://github.com/adobe-fonts/source-sans) under another name (both SIL Open Font License).
