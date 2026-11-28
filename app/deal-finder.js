// Honest Friday: renders the checked deals and wires up search, filters and
// sorting. The starting filter state is read from the URL query string, so a
// link (or a screenshot) can show the finder already filtered, e.g.
//   ?category=TVs  ?store=Best+Buy  ?min=50  ?q=robot  ?verdict=record-low

import { CHECKED_DATE, DEALS, SOURCES, VERDICTS } from "./deals-data.js";
import { discountPercent, escapeHtml, formatMoney, savingsAmount } from "./format.js";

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
    verdict: params.get("verdict") ?? "all",
    sort: SORT_ORDERS[params.get("sort")] ? params.get("sort") : "discount",
  };
}

function writeFiltersToUrl(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.store !== "all") params.set("store", filters.store);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.minDiscount > 0) params.set("min", String(filters.minDiscount));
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

function renderStats() {
  const stores = new Set(DEALS.map((deal) => deal.store));
  const recordLows = DEALS.filter((deal) => deal.verdict === "record-low").length;
  const totalSavings = DEALS.reduce((sum, deal) => sum + savingsAmount(deal), 0);
  document.querySelector("#stat-deals").textContent = String(DEALS.length);
  document.querySelector("#stat-stores").textContent = String(stores.size);
  document.querySelector("#stat-record").textContent = String(recordLows);
  document.querySelector("#stat-savings").textContent = formatMoney(totalSavings);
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
    </div>
    <h3 class="deal-name">${escapeHtml(deal.name)}</h3>
    <p class="deal-blurb">${escapeHtml(deal.blurb)}</p>
    <p class="price-row">
      <span class="price-now">${formatMoney(deal.price)}</span>
      <span class="price-usual">${formatMoney(deal.usual)}</span>
      <span class="price-off">-${discountPercent(deal)}%</span>
    </p>
    <p class="save-row">You save ${formatMoney(savingsAmount(deal))}</p>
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

function describeFilters(filters) {
  const parts = [];
  if (filters.query) parts.push(`matching “${filters.query}”`);
  if (filters.store !== "all") parts.push(`at ${filters.store}`);
  if (filters.category !== "all") parts.push(`in ${filters.category}`);
  if (filters.minDiscount > 0) parts.push(`at least ${filters.minDiscount}% off`);
  if (filters.verdict !== "all") parts.push(`rated “${VERDICTS[filters.verdict].label}”`);
  return parts.length ? ` ${parts.join(", ")}` : "";
}

function renderDeals(filters) {
  const visible = applyFilters(DEALS, filters).sort(SORT_ORDERS[filters.sort]);
  const grid = document.querySelector("#deal-grid");
  grid.innerHTML = visible.map(dealCardHtml).join("");
  document.querySelector("#empty-state").hidden = visible.length > 0;
  document.querySelector("#result-count").textContent =
    `Showing ${visible.length} of ${DEALS.length} checked deals${describeFilters(filters)}.`;
}

function syncControls(filters) {
  document.querySelector("#search-input").value = filters.query;
  document.querySelector("#store-filter").value = filters.store;
  document.querySelector("#category-filter").value = filters.category;
  document.querySelector("#discount-filter").value = String(filters.minDiscount);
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
      verdict: "all",
      sort: "discount",
    });
    syncControls(filters);
    update();
  });
}

function initDealFinder() {
  const filters = readFiltersFromUrl();
  renderStats();
  renderFilterOptions();
  syncControls(filters);
  bindControls(filters);
  renderDeals(filters);
}

initDealFinder();
