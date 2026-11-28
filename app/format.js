// Small formatting helpers for prices and discounts, shared by the renderer.

export function formatMoney(amount) {
  const hasCents = Math.round(amount * 100) % 100 !== 0;
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  });
}

export function discountPercent(deal) {
  if (!deal.usual || deal.usual <= deal.price) return 0;
  return Math.round((1 - deal.price / deal.usual) * 100);
}

export function savingsAmount(deal) {
  return Math.max(0, deal.usual - deal.price);
}

export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
