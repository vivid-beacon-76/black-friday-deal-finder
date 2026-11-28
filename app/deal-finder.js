// Honest Friday: renders the checked deals and wires up search, filters and
// sorting. The starting filter state is read from the URL query string, so a
// link (or a screenshot) can show the finder already filtered, e.g.
//   ?category=TVs  ?store=Best+Buy  ?min=50  ?q=robot  ?verdict=record-low
//   ?max=500  ?list=1&star=<deal names joined by |>

import { CHECKED_DATE, DEALS, PRICE_CHECKS, SOURCES, VERDICTS } from "./deals-data.js";
import { discountPercent, escapeHtml, formatMoney, savingsAmount } from "./format.js";

// Shortlist: the visitor's own picks, starred on the cards. Kept in the
// browser (localStorage) and mirrored into the URL, so a shortlist view
// has a link of its own — the big price trackers keep watchlists behind
// accounts; this one travels with the link instead.
const SHORTLIST = new Set(loadShortlist());

function loadShortlist() {
  try {
    const parsed = JSON.parse(localStorage.getItem("hf-shortlist") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveShortlist() {
  try {
    localStorage.setItem("hf-shortlist", JSON.stringify([...SHORTLIST]));
  } catch {
    // Blocked storage (private mode, sandboxed frame): the list still
    // works for this visit and through the URL.
  }
}

const CATEGORY_ICONS = {
  TVs: "icon-tv",
  Audio: "icon-audio",
  "Robot Vacuums": "icon-robot",
  "Smart Home": "icon-home",
  Gaming: "icon-gaming",
  Monitors: "icon-monitor",
  Power: "icon-power",
  Accessories: "icon-tag",
  Streaming: "icon-play",
  "Wi-Fi & Networking": "icon-wifi",
  Drones: "icon-drone",
  "3D Printing": "icon-cube",
  "E-Readers": "icon-book",
  "E-Bikes": "icon-bike",
  Laptops: "icon-laptop",
};

const SORT_ORDERS = {
  discount: (a, b) => discountPercent(b) - discountPercent(a),
  savings: (a, b) => savingsAmount(b) - savingsAmount(a),
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
};

function readFiltersFromUrl() {
  const params = new URLSearchParams(location.search);
  return {
    query: params.get("q") ?? "",
    store: params.get("store") ?? "all",
    category: params.get("category") ?? "all",
    minDiscount: Number(params.get("min") ?? 0),
    maxPrice: Number(params.get("max") ?? 0),
    verdict: params.get("verdict") ?? "all",
    shortlistOnly: params.get("list") === "1",
    sort: SORT_ORDERS[params.get("sort")] ? params.get("sort") : "discount",
  };
}

function writeFiltersToUrl(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.store !== "all") params.set("store", filters.store);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.minDiscount > 0) params.set("min", String(filters.minDiscount));
  if (filters.maxPrice > 0) params.set("max", String(filters.maxPrice));
  if (SHORTLIST.size > 0) params.set("star", [...SHORTLIST].join("|"));
  if (filters.shortlistOnly) params.set("list", "1");
  if (filters.verdict !== "all") params.set("verdict", filters.verdict);
  if (filters.sort !== "discount") params.set("sort", filters.sort);
  const query = params.toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

function applyFilters(deals, filters) {
  const needle = filters.query.trim().toLowerCase();
  return deals.filter((deal) => {
    if (filters.store !== "all" && deal.store !== filters.store) return false;
    if (filters.category !== "all" && deal.category !== filters.category) return false;
    if (filters.verdict !== "all" && deal.verdict !== filters.verdict) return false;
    if (filters.maxPrice > 0 && deal.price > filters.maxPrice) return false;
    if (filters.shortlistOnly && !SHORTLIST.has(deal.name)) return false;
    if (discountPercent(deal) < filters.minDiscount) return false;
    if (needle) {
      const haystack = `${deal.name} ${deal.category} ${deal.store}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

function fillSelectWithCounts(select, values, allLabel) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const options = [`<option value="all">${allLabel} (${values.length})</option>`];
  for (const value of [...counts.keys()].sort()) {
    options.push(
      `<option value="${escapeHtml(value)}">${escapeHtml(value)} (${counts.get(value)})</option>`,
    );
  }
  select.innerHTML = options.join("");
}

function renderFilterOptions() {
  fillSelectWithCounts(
    document.querySelector("#store-filter"),
    DEALS.map((deal) => deal.store),
    "All stores",
  );
  fillSelectWithCounts(
    document.querySelector("#category-filter"),
    DEALS.map((deal) => deal.category),
    "All categories",
  );
  const verdictSelect = document.querySelector("#verdict-filter");
  const verdictOptions = ['<option value="all">Any verdict</option>'];
  for (const key of Object.keys(VERDICTS)) {
    const count = DEALS.filter((deal) => deal.verdict === key).length;
    if (count > 0) {
      verdictOptions.push(`<option value="${key}">${VERDICTS[key].label} (${count})</option>`);
    }
  }
  verdictSelect.innerHTML = verdictOptions.join("");
}

const TREND_MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];

// Six monthly points, Jun -> Nov, drawn ONLY from documented prices: the
// usual price (or a documented street-price base), any earlier price the
// source recorded for a specific month (deal.history), and today's checked
// price as the last point. Months with no documented change stay flat —
// the chart never invents a wiggle.
function trendSeries(deal) {
  const base = deal.trendBase ?? deal.usual;
  const points = new Array(TREND_MONTHS.length).fill(base);
  for (const mark of deal.history ?? []) points[mark.m] = mark.p;
  points[points.length - 1] = deal.price;
  return points;
}

function trendChartHtml(deal) {
  const points = trendSeries(deal);
  const low = Math.min(...points);
  const high = Math.max(...points);
  const span = Math.max(high - low, high * 0.08, 1);
  const width = 100;
  const height = 38;
  const pad = 4;
  const x = (i) => pad + (i * (width - pad * 2)) / (points.length - 1);
  const y = (v) => height - pad - ((v - (low - span * 0.12)) / (span * 1.24)) * (height - pad * 2);
  const coords = points.map((v, i) => [x(i), y(v)]);
  const line = coords.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(" ");
  const area = `${pad},${height} ${line} ${width - pad},${height}`;
  const isLowest = deal.price <= low;
  const earlierLow = points.slice(0, -1).indexOf(low);
  const pill = isLowest
    ? `<span class="trend-pill trend-pill-low">Lowest in 6 months</span>`
    : `<span class="trend-pill trend-pill-was">Was ${formatMoney(low)} in ${TREND_MONTHS[earlierLow]}</span>`;
  const dots = coords
    .map(([cx, cy], i) => {
      const documented = i === points.length - 1 || (deal.history ?? []).some((h) => h.m === i);
      return documented
        ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${i === points.length - 1 ? 2.6 : 1.7}" class="trend-dot"/>`
        : "";
    })
    .join("");
  const note = deal.trendNote
    ? `<p class="trend-note">${escapeHtml(deal.trendNote)}</p>`
    : "";
  // The real drop: today's price against the documented June price, which
  // is not always the flattering "usual" price the headline discount uses.
  const dropPct = Math.round((1 - deal.price / points[0]) * 100);
  const dropText = dropPct > 0 ? ` · -${dropPct}% since Jun` : "";
  return `
    <div class="trend ${isLowest ? "trend-lowest" : "trend-waslower"}">
      <div class="trend-head">
        <span class="trend-title">Price trend · last 6 months</span>
        ${pill}
      </div>
      <svg class="trend-chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="${area}" class="trend-area"/>
        <polyline points="${line}" class="trend-line"/>
        ${dots}
      </svg>
      <div class="trend-axis">
        <span>${TREND_MONTHS[0]} · ${formatMoney(points[0])}</span>
        <span>Today · ${formatMoney(deal.price)}${dropText}</span>
      </div>
      ${note}
    </div>`;
}

function dealCardHtml(deal) {
  const verdict = VERDICTS[deal.verdict];
  const source = SOURCES[deal.source];
  const icon = CATEGORY_ICONS[deal.category] ?? "icon-tag";
  return `
  <article class="deal-card">
    <div class="card-top">
      <span class="chip chip-category">
        <svg class="icon" aria-hidden="true"><use href="#${icon}"></use></svg>
        ${escapeHtml(deal.category)}
      </span>
      <span class="chip chip-store">${escapeHtml(deal.store)}</span>
      <button type="button" class="star-btn${SHORTLIST.has(deal.name) ? " on" : ""}" data-star="${escapeHtml(deal.name)}" aria-pressed="${SHORTLIST.has(deal.name)}" title="Star it onto your shortlist">${SHORTLIST.has(deal.name) ? "★" : "☆"}</button>
    </div>
    <h3 class="deal-name">${escapeHtml(deal.name)}</h3>
    <p class="deal-blurb">${escapeHtml(deal.blurb)}</p>
    <p class="price-row">
      <span class="price-now">${formatMoney(deal.price)}</span>
      <span class="price-usual">${formatMoney(deal.usual)}</span>
      <span class="price-off">-${discountPercent(deal)}%</span>
    </p>
    <p class="save-row">You save ${formatMoney(savingsAmount(deal))}</p>
    ${trendChartHtml(deal)}
    <div class="verdict verdict-${deal.verdict}">
      <span class="verdict-label">${escapeHtml(verdict.label)}</span>
      <span class="verdict-evidence">${escapeHtml(deal.evidence)}</span>
    </div>
    <p class="checked-row">Price checked ${CHECKED_DATE} · read at
      <a href="${source.url}" target="_blank" rel="noopener">${escapeHtml(source.label)}</a>
    </p>
    <a class="deal-link" href="${deal.url}" target="_blank" rel="noopener">
      View at ${escapeHtml(deal.store)} <span aria-hidden="true">→</span>
    </a>
  </article>`;
}

// Hot picks: the products shoppers actually hunt for on Black Friday
// weekend — Apple's earbuds, the doorbuster TV, the kitchen staple —
// chosen from the checked deals by name.
const HOT_PICKS = [
  { name: "Apple AirPods Pro 3 with 2 Years of AppleCare+", query: "AirPods", tag: "The earbuds everyone waits all year for" },
  { name: "TCL 55-inch QM8CG Mini-LED TV (55QM8CG)", query: "QM8CG", tag: "The doorbuster: 70% off a flagship Mini-LED" },
  { name: "Instant Pot 6-Qt 9-in-1 Pressure Cooker Bundle", query: "Instant Pot", tag: "The Black Friday staple, back at its holiday price" },
];

function renderPicks() {
  const row = document.querySelector("#picks-row");
  row.innerHTML = HOT_PICKS.map((pick) => {
    const deal = DEALS.find((d) => d.name === pick.name);
    if (!deal) return "";
    return `
    <article class="pick-card">
      <p class="pick-kicker">Hot pick · ${escapeHtml(deal.store)}</p>
      <h3 class="pick-name">${escapeHtml(deal.name)}</h3>
      <p class="pick-tag">${escapeHtml(pick.tag)}</p>
      <p class="price-row">
        <span class="price-now pick-price">${formatMoney(deal.price)}</span>
        <span class="price-usual pick-usual">${formatMoney(deal.usual)}</span>
        <span class="price-off">-${discountPercent(deal)}%</span>
      </p>
      <a class="pick-link" href="?q=${encodeURIComponent(pick.query)}">See its 6-month price trend <span aria-hidden="true">→</span></a>
    </article>`;
  }).join("");
}

// Price check: the same product priced at every store that sells it, so
// "where is it cheapest?" gets a comparison instead of one card's number.
// The lowest row is marked; rows whose basket differs (a bundle, a gift
// card instead of a cut) say so in their note rather than hiding it.
function priceCheckHtml(check) {
  const lowest = Math.min(...check.rows.map((row) => row.price));
  const rows = check.rows
    .map((row) => {
      const source = SOURCES[row.source];
      const pill =
        row.price === lowest ? `<span class="check-pill">Lowest</span>` : "";
      return `
      <div class="check-row">
        <div class="check-main">
          <span class="check-store">${escapeHtml(row.store)}</span>
          <span class="check-note">${escapeHtml(row.note)} · per
            <a href="${source.url}" target="_blank" rel="noopener">${escapeHtml(source.label)}</a>
          </span>
        </div>
        <span class="check-price">${formatMoney(row.price)} ${pill}</span>
      </div>`;
    })
    .join("");
  return `
  <article class="check-card">
    <h3 class="check-product">${escapeHtml(check.product)}</h3>
    <p class="check-intro">${escapeHtml(check.intro)}</p>
    <div class="check-rows">${rows}</div>
    <p class="check-foot">${escapeHtml(check.footnote)}</p>
  </article>`;
}

function renderPriceChecks() {
  document.querySelector("#price-checks").innerHTML =
    PRICE_CHECKS.map(priceCheckHtml).join("");
}

function picksVisible(filters) {
  return (
    !filters.query &&
    filters.store === "all" &&
    filters.category === "all" &&
    filters.minDiscount === 0 &&
    filters.maxPrice === 0 &&
    !filters.shortlistOnly &&
    filters.verdict === "all"
  );
}

function describeFilters(filters) {
  const parts = [];
  if (filters.query) parts.push(`matching “${filters.query}”`);
  if (filters.store !== "all") parts.push(`at ${filters.store}`);
  if (filters.category !== "all") parts.push(`in ${filters.category}`);
  if (filters.minDiscount > 0) parts.push(`at least ${filters.minDiscount}% off`);
  if (filters.maxPrice > 0) parts.push(`up to ${formatMoney(filters.maxPrice)}`);
  if (filters.shortlistOnly) parts.push("in your shortlist");
  if (filters.verdict !== "all") parts.push(`rated “${VERDICTS[filters.verdict].label}”`);
  return parts.length ? ` ${parts.join(", ")}` : "";
}

// The shortlist bar: totals for the visitor's own picks only — what the
// whole board would cost is a number nobody needs, but what YOUR picks
// cost, and save, is the number a shopper actually decides by.
function renderShortlistBar(filters) {
  const bar = document.querySelector("#shortlist-bar");
  if (SHORTLIST.size === 0) {
    bar.hidden = true;
    bar.innerHTML = "";
    return;
  }
  const picked = DEALS.filter((deal) => SHORTLIST.has(deal.name));
  const total = picked.reduce((sum, deal) => sum + deal.price, 0);
  const saving = picked.reduce((sum, deal) => sum + savingsAmount(deal), 0);
  bar.hidden = false;
  bar.innerHTML = `
    <span>★ <strong>Your shortlist:</strong> ${picked.length} deal${picked.length === 1 ? "" : "s"} · total ${formatMoney(total)} · you save ${formatMoney(saving)} vs usual prices</span>
    <button type="button" class="bar-btn" id="shortlist-toggle">${filters.shortlistOnly ? "Show all deals" : "Show shortlist only"}</button>
    <button type="button" class="bar-btn" id="shortlist-clear">Clear</button>
    <span class="bar-note">This view has its own link — copy it from the address bar to share your shortlist.</span>`;
  bar.querySelector("#shortlist-toggle").addEventListener("click", () => {
    filters.shortlistOnly = !filters.shortlistOnly;
    writeFiltersToUrl(filters);
    renderDeals(filters);
  });
  bar.querySelector("#shortlist-clear").addEventListener("click", () => {
    SHORTLIST.clear();
    saveShortlist();
    filters.shortlistOnly = false;
    writeFiltersToUrl(filters);
    renderDeals(filters);
  });
}

function renderDeals(filters) {
  const visible = applyFilters(DEALS, filters).sort(SORT_ORDERS[filters.sort]);
  document.querySelector("#top-picks").hidden = !picksVisible(filters);
  document.querySelector("#price-check").hidden = !picksVisible(filters);
  const grid = document.querySelector("#deal-grid");
  grid.innerHTML = visible.map(dealCardHtml).join("");
  document.querySelector("#empty-state").hidden = visible.length > 0;
  document.querySelector("#result-count").textContent =
    `Showing ${visible.length} of ${DEALS.length} checked deals${describeFilters(filters)}.`;
  renderShortlistBar(filters);
}

function syncControls(filters) {
  document.querySelector("#search-input").value = filters.query;
  document.querySelector("#store-filter").value = filters.store;
  document.querySelector("#category-filter").value = filters.category;
  document.querySelector("#discount-filter").value = String(filters.minDiscount);
  document.querySelector("#max-price").value = String(
    filters.maxPrice > 0 ? filters.maxPrice : 2000,
  );
  document.querySelector("#max-price-note").textContent =
    filters.maxPrice > 0 ? `Up to ${formatMoney(filters.maxPrice)}` : "Any price";
  document.querySelector("#verdict-filter").value = filters.verdict;
  document.querySelector("#sort-select").value = filters.sort;
}

function bindControls(filters) {
  const update = () => {
    writeFiltersToUrl(filters);
    renderDeals(filters);
  };
  document.querySelector("#search-input").addEventListener("input", (event) => {
    filters.query = event.target.value;
    update();
  });
  document.querySelector("#store-filter").addEventListener("change", (event) => {
    filters.store = event.target.value;
    update();
  });
  document.querySelector("#category-filter").addEventListener("change", (event) => {
    filters.category = event.target.value;
    update();
  });
  document.querySelector("#discount-filter").addEventListener("change", (event) => {
    filters.minDiscount = Number(event.target.value);
    update();
  });
  document.querySelector("#max-price").addEventListener("input", (event) => {
    const value = Number(event.target.value);
    filters.maxPrice = value >= 2000 ? 0 : value;
    document.querySelector("#max-price-note").textContent =
      filters.maxPrice > 0 ? `Up to ${formatMoney(filters.maxPrice)}` : "Any price";
    update();
  });
  document.querySelector("#deal-grid").addEventListener("click", (event) => {
    const button = event.target.closest("[data-star]");
    if (!button) return;
    const name = button.getAttribute("data-star");
    if (SHORTLIST.has(name)) SHORTLIST.delete(name);
    else SHORTLIST.add(name);
    saveShortlist();
    writeFiltersToUrl(filters);
    renderDeals(filters);
  });
  document.querySelector("#verdict-filter").addEventListener("change", (event) => {
    filters.verdict = event.target.value;
    update();
  });
  document.querySelector("#sort-select").addEventListener("change", (event) => {
    filters.sort = event.target.value;
    update();
  });
  document.querySelector("#clear-filters").addEventListener("click", () => {
    Object.assign(filters, {
      query: "",
      store: "all",
      category: "all",
      minDiscount: 0,
      maxPrice: 0,
      shortlistOnly: false,
      verdict: "all",
      sort: "discount",
    });
    syncControls(filters);
    update();
  });
}

function initDealFinder() {
  const filters = readFiltersFromUrl();
  const starParam = new URLSearchParams(location.search).get("star");
  if (starParam) {
    for (const name of starParam.split("|")) {
      if (DEALS.some((deal) => deal.name === name)) SHORTLIST.add(name);
    }
  }
  renderPicks();
  renderPriceChecks();
  renderFilterOptions();
  syncControls(filters);
  bindControls(filters);
  renderDeals(filters);
}

initDealFinder();
