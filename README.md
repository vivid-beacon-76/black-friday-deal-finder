[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/vivid-beacon-76/black-friday-deal-finder/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/vivid-beacon-76/black-friday-deal-finder/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

# Honest Friday — a Black Friday deal finder that shows its work

A static deal-finder site built for the make.fun "best real Black Friday deal
finder" bounty. Every deal on the board was found and read by the agent that
built the site on **Saturday, November 28, 2026** (the morning after Black
Friday), at a named source, and every deal carries an honest verdict —
**Record low**, **Strong price**, or **Routine sale** — with the evidence it
rests on.

## The deals

- 58 deals across 10 stores (Amazon, Best Buy, Costco, B&H Photo Video,
  Walmart, Target, Home Depot, eBay, Lenovo, LG Electronics) and
  17 categories, each with its product, store, link to the product at that
  store, sale price, usual price, computed discount, check date and source.
- Prices and usual prices were read in the Gagadget "40 Best Black Friday
  Deals of 2026" roundup (whose prices were re-checked against Amazon price
  history on Nov 27) and in Slickdeals Black Friday frontpage threads.
  Discounts are computed from the two printed numbers, so the math on every
  card adds up.
- The verdicts use the sources' own price-history notes: a deal that merely
  *matches* its record is labelled Record low; one that was a few dollars
  cheaper earlier in the year is labelled Strong price, with the cheaper
  sighting named in the evidence; the 16%-off MacBook Air is labelled the
  Routine sale it is.
- Three cross-store **price checks** line the same product up at every
  store that sells it: Apple AirPods Pro 3 (Amazon, Walmart, Costco, the
  Apple Store), Apple AirPods Max 2 (Walmart, Amazon, the Apple Store) and
  a Milwaukee M18 FUEL miter saw kit (Home Depot vs Ace Hardware) — lowest
  rows marked, and basket differences stated on the rows (Costco's AirPods
  are a bundle with 2 years of AppleCare+; Apple's AirPods Pro 3 row is a
  $50 gift card, not a price cut). Those rows rest on CNN Underscored's
  Apple Black Friday roundup (Nov 26), The Tech Hacker's AirPods deals
  roundup (Nov 27) and the Slickdeals threads' own price tables, each row
  naming its report.
- A **shortlist** works the way the big price trackers' watchlists do,
  minus the account: star any card and a bar totals YOUR picks — what they
  cost together and what they save against their usual prices. The list
  lives in the browser and in the URL (`?list=1&star=…`), so a shortlist
  can be shared by sending the link. Each trend chart also prints the real
  drop — today's price against the documented June price, which is not
  always the flattering "usual" price the headline discount is computed
  from — and a max-price slider joins the filters.

## The site

Plain static files under `app/` — no build step, no network requests, works
from any static host with `app/` at its root:

- `app/index.html` — page structure, header, category shortcuts, filter
  controls, footer methodology, and the inline SVG icon set.
- `app/style.css` — the original "paper receipt" theme, phone layout included.
- `app/deals-data.js` — the checked deals, the cross-store price check, and
  their sources, as data.
- `app/deal-finder.js` — search, filters (store, category, discount,
  max price, verdict), sorting, and rendering, including the hot picks,
  the price checks and the shortlist. Filter state lives in the URL query
  string, so `?category=TVs`, `?min=50` or `?q=robot` open the finder
  already filtered.
- `app/format.js` — money, discount and escaping helpers.

## Running it

Preview locally (serves `app/` at the root, like the scorer):

```sh
node serve.ts          # http://localhost:8080
```

Hand it in (copies `app/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's vendored library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`vendor/makefun-frontend.ts` is the competition kit's dossier library,
included unchanged on purpose: the scorer rebuilds the dossier with its own
copy and compares the two byte for byte.

## Screenshots

`screenshots/` holds unedited renders of this site in a desktop browser and
at a phone size, including a discount-filtered view and a shortlist view
opened from its share link.
`shots.json` says which view each file shows.

## License

MIT — see `LICENSE`.
