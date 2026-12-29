# How well does it work?

Measured in December 2026 with `src/effect.js` as it is in version 0.1.0.

## The data

- **Walmart**, from the M5 forecasting competition (copy in [Nixtla/m5-forecasts](https://github.com/Nixtla/m5-forecasts)): units and prices of 2,484 food and household products in 10 stores, 2011 to 2016. Here in weeks, added up over the stores, or from one store where the table says so.
- **Dominick's**, a supermarket chain in Chicago: orange juice, 11 brands in 83 stores, published by the Kilts Center of Chicago Booth. Used only at the beginning, to see whether the idea works at all.

None of this data is in this repository. The page's example is invented.

The products of Walmart were split into two halves. One was used to choose the method. The table below comes from the other half, which was not used for any choice.

## The trials

One trial: take 40 to 150 products of one department and 104 weeks. Choose some whose price stayed the same for 26 weeks. In the middle of these weeks, raise their price by 10% on paper, and remove a known share of the units they sold after that. The unit cost is 70% of the old price, so that profit rises as long as fewer than 25% of the units are lost. Then ask the page, which does not know which part was invented.

"Inside the range" should be 95%. "Half the range" is what the page adds and subtracts from its best guess for the units (median).

| Products that changed | Units | Products to compare with (median) | Inside the range | Half the range | Profit: right | Cannot tell | Wrong | Before and after: wrong |
|---|---|---|---|---|---|---|---|---|
| 1 | the same | 33 | 90.9% | 54% | 27% | 72% | 1.3% | 10.1% |
| 5 | the same | 49 | 95.3% | 27% | 53% | 47% | 0.1% | 2.5% |
| 20 | the same | 35 | 94.2% | 18% | 82% | 18% | 0% | 0.3% |
| 40 | the same | 39 | 92.4% | 14% | 90% | 10% | 0% | 0% |
| 20, each in another week | the same | 35 | 94.1% | 15% | 89% | 11% | 0% | 0% |
| 20, only 6 weeks after | the same | 38 | 92.8% | 17% | 84% | 16% | 0% | 0.1% |
| 10 in 5 stores, as separate rows | the same | 21 | 97.5% | 35% | 15% | 85% | 0% | 1.8% |
| 1 | −35% | 32 | 92.8% | 34% | 8.9% | 89% | 2.2% | 21.7% |
| 5 | −10% | 49 | 94.5% | 24% | 27% | 72% | 0.2% | 10.1% |
| 5 | −35% | 49 | 94.5% | 18% | 18% | 81% | 0.7% | 11.9% |
| 20 | −10% | 37 | 94.0% | 16% | 53% | 47% | 0% | 3.9% |
| 20 | −35% | 37 | 93.7% | 12% | 35% | 65% | 0.2% | 8.1% |
| 5 in one store | the same | 54 | 94.7% | 48% | 20% | 80% | 0.3% | 11.4% |
| 20 in one store | the same | 43 | 97.0% | 30% | 42% | 58% | 0% | 3.4% |
| 20 in one store | −10% | 43 | 95.9% | 27% | 18% | 82% | 0.4% | 11.0% |
| 20 in one store | −35% | 43 | 95.7% | 20% | 11% | 89% | 0.2% | 18.3% |
| 20, price −20% | +50% | 37 | 93.7% | 27% | 100% | 0% | 0% | 0% |

About 1,000 trials in each row, so a share of 95% is known to about 1.4 points. "Before and after" says that profit went up if the units after the change, times the new margin, are more than the units before, times the old one. It never says that it cannot tell.

**False alarms.** Where the units stayed the same, the page was sure of a change in units in 3% to 9% of the trials (100% minus "inside the range").

**The best guess is not better than before and after.** With 20 products and unchanged units, the median error was 6.2% for the page and 6.1% for before and after; with 5 products 8.2% and 8.3%; with 20 products of one store 8.9% and 8.8%. In the data of single stores at Dominick's, a comparison with other stores was much better (13% against 37%), because there the same product with the old price could be seen next door.

**The dots.** 20 products, all trials together: how often had profit really gone up, if this share of the tries said so?

| Share of the tries | 0–10% | 10–20% | 20–30% | 30–40% | 40–50% | 50–60% | 60–70% | 70–80% | 80–90% | 90–100% |
|---|---|---|---|---|---|---|---|---|---|---|
| Really up | 11% | 29% | 38% | 38% | 55% | 63% | 76% | 82% | 84% | 95% |

These depend on how many of the trials were made with a rise and with a fall, so read them as "roughly in line", not as a promise.

**Products that were not chosen by chance.** 20 products of one store, units unchanged, about 490 trials in each row. "Just" compares the 13 weeks before the change with the 13 weeks before those.

| Prices were raised for | Units looked different by (median) | Inside the range |
|---|---|---|
| any products | −3% | 96% |
| products from the third that sells most | −6% | 93% |
| products from the third that sells least | +12% | 83% |
| products from the third that had just grown most | −10% | 85% |
| products from the third that had just dropped most | +9% | 87% |

## What was chosen, and why

- **The median of the peers, not their mean.** A few products that take off pull the mean up; with it, the guess was worse than before and after.
- **Tripled or fallen to a third: left out.** In the real changes at Walmart, many of the largest jumps were launches and products that were given up. For a large price change the limit is wider, since a price that is halved can triple the sales.
- **The luck of products that sell about as much.** What sells little jumps more, and more often upwards. With the luck of all peers, the units of the best sellers looked 13% lower than they were, and those of the slowest 18% higher (the truth was inside the range in 87% and 68% of these trials).
- **Half of the peers at a time, and a wider range with few peers.** Without that the range was too narrow: the true value was inside less often than it should be.
- **13 weeks.** Long enough to calm single weeks, short enough that the season is still the same.

## What was not measured

- Real price changes with a known effect. Nobody has them without an experiment. In the trials the products were chosen by chance; in a real shop somebody chose them for a reason, and that can be a larger error than all of the above.
- Shops other than Walmart, and goods other than food and household. Fashion or electronics, where few prices stay the same, will often get no answer.
- Customers who move from one product to another.
- Sales that fall slowly over a year after an increase.

## Known limits

- The old and the new price must each hold for about 70% of 13 weeks, or for 8 weeks if another change is near. Two steps within fewer weeks are therefore not found, because nobody could say which one did it.
- If the table has the revenue and no price, the price is the revenue divided by the units. It moves a little every week, because of coupons for example. Prices within 2% then count as the same, and only changes of 4% or more are found.
- If the table has no rows with 0, a week that is missing between two sales of a product counts as a week without a sale. A product that was not on the shelf for a while then looks as if nobody wanted it.
- A change needs 4 weeks before and after it.
- All products of the table are used for the comparison, whatever they are. If the table mixes ice cream and soup, the season of one is taken for the other. Put products into the table that share a season.
