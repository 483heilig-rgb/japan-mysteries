/* All money is calculated in integer kopecks. Empty extra fields remain unknown. */
(function (root) {
  'use strict';
  const money = n => Math.round(Math.max(0, Number(n) || 0) * 100);
  function calculate(products, quantities, extras, count, budget) {
    const gifts = Math.min(9, Math.max(1, Math.trunc(Number(count) || 1)));
    const subtotal = products.reduce((sum, p) => sum + money(p.price) * Math.min(99, Math.max(0, Math.trunc(Number(quantities[p.id]) || 0))), 0);
    const supplied = v => v !== '' && v !== null && v !== undefined;
    const packaging = supplied(extras.packaging) ? money(extras.packaging) : 0;
    const branding = supplied(extras.branding) ? money(extras.branding) : 0;
    const delivery = supplied(extras.delivery) ? money(extras.delivery) : 0;
    const perGift = subtotal + packaging + branding;
    const total = perGift * gifts + delivery;
    const average = total / gifts;
    return { gifts, subtotal, perGift, total, average, remaining: money(budget) - average,
      unknown: ['packaging','branding','delivery'].filter(k => !supplied(extras[k])),
      items: products.reduce((n,p) => n + Math.min(99,Math.max(0,Math.trunc(Number(quantities[p.id])||0))), 0) };
  }
  const api = {calculate};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GiftMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
