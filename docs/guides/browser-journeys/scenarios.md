---
title: Check prices with a CSV
description: "Run one browser journey for many products, quantities and discounts from a CSV file, check each total to the cent, and learn whether a wrong total comes from the frontend, the API or the recording."
sidebar_position: 2
---

# Check prices with a CSV

A cart journey that passes for one product says little about the others. With a CSV, the same journey runs once for each row, and each row is a test of its own with its own result. The totals you expect come from the file, not from the page, so a wrong price on the page cannot become the expected one.

This needs proxymock newer than v2.5.1696.

## Write the CSV

```csv title="cart.csv"
Scenario,Product ID,Quantity,Expected total,Checkout
One hoodie with shipping,kube-hoodie,1,$64.32,enabled
Three mugs get 10% off,etcd-mug,3,$52.66,enabled
Sold-out lamp,istio-lamp,1,,disabled
```

`Scenario` is required and names the test. Capitals, spaces and underscores in column names do not matter, so `Expected total` and `expected_total` are the same column. These columns have a meaning; any other is yours to read in the journey.

| Column | Meaning |
| --- | --- |
| `Scenario` | The test's name. Each row needs its own. |
| `SKU`, `Product ID` or `Variant ID` | The product, which the report shows when the row fails. |
| `Expected total` | The total the page must show. |
| `Unit price`, `Quantity`, `Discount pct`, `Shipping`, `Tax` | Without an `Expected total`, the total is calculated from these. The discount applies to the price times the quantity and is rounded to the cent, then shipping and tax are added. |
| `Checkout` | Whether the button is `enabled` or `disabled`. Enabled when empty. |

A row with no total, and no unit price and quantity to calculate one from, is not checked for it. The results say so.

## Write the journey

Let a model write it. It uses the page with one row, then proxymock runs the result with every row:

```bash
proxymock journeys create "add the product to the cart in this quantity and check the total" \
  --in proxymock/recorded --url http://localhost:5173 --scenarios cart.csv \
  --out journeys --model claude-sonnet-5-5
```

The spec, the CSV and a helper named `scenarios.ts` are written to `journeys`. A row whose total is wrong is reported and does not stop the journey from being kept, because finding it is the point. At least one row must pass.

Or write it by hand, with [the helper from our demo store](https://github.com/speedscale/mock-lab/blob/main/labs/frontend-isolation/cart-scenarios/scenarios.ts) beside your spec:

```ts title="journeys/cart.spec.ts"
import { test } from '@playwright/test';

import { expectAvailable, expectTotal, scenarios } from './scenarios';

for (const s of scenarios('cart.csv')) {
  test(s.title, s.details, async ({ page }) => {
    await page.goto(`/products/${s.get('product_id')}`);
    if (!(await expectAvailable(s, page.getByRole('button', { name: 'Add to cart' })))) return;
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('link', { name: 'View cart' }).click();
    await page.getByLabel('Quantity').fill(s.get('quantity'));
    await expectTotal(s, page.getByTestId('cart-total'));
  });
}
```

| Function | What it does |
| --- | --- |
| `scenarios(file)` | The CSV's rows. The file sits beside the helper. |
| `s.get(column)`, `s.has(column)` | A value in the row, and whether it has one. |
| `expectTotal(s, element)` | Checks that the element shows the row's total. |
| `expectAmount(s, column, element)` | Checks that the element shows the amount in a column, such as `Tax`. |
| `expectAvailable(s, button)` | Checks that the button is enabled or disabled as `Checkout` says. Returns `false` when it is disabled as expected, so the journey can stop there. |

Amounts are compared to the cent: `$129.00` does not pass for `29.00`. The element must hold one amount. The helper needs only Playwright, so the journey also runs without proxymock.

## Record every row

A replay can only answer calls the recording holds. Run the journey once against a backend that is safe to test against:

```bash
proxymock journeys record --browser journeys --url http://localhost:5173 --out proxymock/cart
```

To test another product later, add its row and record again. The spec does not change.

## Read a failure

```text
  ✗ One hoodie with shipping (cart.spec.ts:7) 5.143s
      Error: total should be 64.32
      total: expected 64.32, the page shows 64.31
      product: kube-hoodie
      likely cause: a frontend defect: POST http://api.example.com/cart/quote returned total 64.32, as expected, and the page shows 64.31
```

proxymock looks for the expected amount and the shown one in the API responses the page received, and names the call that settles it:

| The output says | What happened | What to do |
| --- | --- | --- |
| `a frontend defect` | The API returned the right total and the page shows another | Fix the frontend |
| `the recording contains the wrong total` | The mock answered with a wrong total and the page shows it | Record again once the API is right, or correct the row if the total is right after all |
| `the API returned the wrong total` | A real API answered with a wrong total | Fix the backend |
| `the frontend made 1 call(s) the recording could not answer` | The product or quantity was never recorded | Record the row |
| `no API response says which of the two is right` | The page calculated the total itself, or got it another way | Check which one is right |

The same explanation is in the [failure bundles](../../proxymock/guides/replay-verdicts.md), in proxymock web, and on the [Journeys tab of a cloud report](./read-results.md#prices-from-a-csv).

## Next steps

- [Protect what a journey buys](./write-journeys.md#protect-what-a-journey-buys) when a repair could pick another product.
- [Heal a journey](./explore-and-heal.md#heal-a-journey-whose-element-moved) after a button is renamed.
- [Run the journeys in a cluster](./run-in-cluster.md). The CSV travels with them.
