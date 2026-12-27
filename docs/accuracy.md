# How well does it work?

Measured in December 2026 with `src/effect.js` as it is in version 0.1.0.

## The data

- **Walmart**, from the M5 forecasting competition (copy in [Nixtla/m5-forecasts](https://github.com/Nixtla/m5-forecasts)): units and prices of 3,049 products in 10 stores, 2011 to 2016. Here in weeks, added up over the stores.
- **Dominick's**, a supermarket chain in Chicago: orange juice, 11 brands in 83 stores, published by the Kilts Center of Chicago Booth. Used only at the beginning, to see whether the idea works at all.

None of this data is in this repository. The page's example is invented.

The products of Walmart were split into two halves. One was used to choose the method. The table below comes from the other half, which was not looked at until the method was final.

## The trials

One trial: take 40 to 150 products of one department and 104 weeks. Choose some whose price stayed the same for 26 weeks. In the middle of these weeks, raise their price by 10% on paper, and remove a known share of the units they sold after that. The unit cost is 70% of the old price, so that profit rises as long as fewer than 25% of the units are lost. Then ask the page, which does not know which part was invented.

"Inside the range" should be 95%. "Half the range" is what the page adds and subtracts from its best guess for the units (median).

| Products that changed | Units | Products to compare with (median) | Inside the range | Half the range | Profit: right | Cannot tell | Wrong | Before and after: wrong |
|---|---|---|---|---|---|---|---|---|
| 1 | the same | 33 | 92.0% | 54% | 23% | 77% | 0.7% | 10.1% |
| 5 | the same | 49 | 96.4% | 27% | 46% | 54% | 0.1% | 2.5% |
| 20 | the same | 35 | 93.8% | 18% | 79% | 22% | 0% | 0.3% |
| 40 | the same | 39 | 93.4% | 14% | 90% | 10% | 0% | 0% |
| 20, each in another week | the same | 35 | 94.0% | 16% | 87% | 13% | 0% | 0% |
| 20, only 6 weeks after | the same | 38 | 94.7% | 18% | 79% | 21% | 0% | 0.1% |
| 10 in 5 stores, as separate rows | the same | 21 | 97.8% | 34% | 16% | 84% | 0% | 1.8% |
| 1 | −35% | 32 | 93.7% | 36% | 6% | 91% | 2.3% | 21.7% |
| 5 | −10% | 49 | 95.8% | 25% | 22% | 78% | 0.2% | 10.1% |
| 5 | −35% | 49 | 95.8% | 18% | 18% | 81% | 0.5% | 11.9% |
| 20 | −10% | 37 | 94.2% | 16% | 48% | 53% | 0% | 3.9% |
| 20 | −35% | 37 | 94.0% | 12% | 43% | 57% | 0.2% | 8.1% |

About 1,000 trials in each row, so a share of 95% is known to about 1.4 points. "Before and after" says that profit went up if the units after the change, times the new margin, are more than the units before, times the old one. It never says that it cannot tell.

**False alarms.** Where the units stayed the same, the page was sure of a change in units in 2% to 8% of the trials (100% minus "inside the range").

**The best guess is not better than before and after.** With 20 products and unchanged units, the median error was 6.3% for the page and 6.1% for before and after; with 5 products 8.6% and 8.3%. In the data of single stores at Dominick's, a comparison with other stores was much better (13% against 37%), because there the same product with the old price could be seen next door.

**The dots.** 20 products, all trials together: how often had profit really gone up, if this share of the tries said so?

| Share of the tries | 0–10% | 10–20% | 20–30% | 30–40% | 40–50% | 50–60% | 60–70% | 70–80% | 80–90% | 90–100% |
|---|---|---|---|---|---|---|---|---|---|---|
| Really up | 11% | 27% | 39% | 55% | 59% | 67% | 76% | 77% | 89% | 96% |

These depend on how many of the trials were made with a rise and with a fall, so read them as "roughly in line", not as a promise.

## What was chosen, and why

- **The median of the peers, not their mean.** A few products that take off pull the mean up; with it, the guess was worse than before and after.
- **Tripled or fallen to a third: left out.** In the real changes at Walmart, many of the largest jumps were launches and products that were given up. For a large price change the limit is wider, since a price that is halved can triple the sales.
- **Half of the peers at a time, and a wider range with few peers.** Without that the range was too narrow: the true value was inside less often than it should be.
- **13 weeks.** Long enough to calm single weeks, short enough that the season is still the same.

## What was not measured

- Real price changes with a known effect. Nobody has them without an experiment. In the trials the products were chosen by chance; in a real shop somebody chose them for a reason, and that can be a larger error than all of the above.
- Shops other than Walmart, and goods other than food and household. Fashion or electronics, where few prices stay the same, will often get no answer.
- Customers who move from one product to another.
- Sales that fall slowly over a year after an increase.

## Known limits

- A new price must hold for about 70% of the weeks that follow, up to 13. Two steps within a few weeks are therefore not found, because nobody could say which one did it.
- A change needs 4 weeks before and after it.
- All products of the table are used for the comparison, whatever they are. If the table mixes ice cream and soup, the season of one is taken for the other. Put products into the table that share a season.
