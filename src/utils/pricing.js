const SHOP_CONFIG = {
  businessName: 'LAUNDRY EXPRESS',
  tagline: 'Fast, Fresh & Spotless Care.',
  codePrefix: 'LE',
  phoneDisplay: process.env.SHOP_PHONE_DISPLAY || '0793 768 322',
  whatsappNumber: process.env.WHATSAPP_NUMBER || '254793768322',
  regularPerKg: 80,
  ironingPerPiece: 100,
  freeDeliveryMinKg: 10,
  smallOrderDeliveryFee: 50,
  items: [
    { key: 'duvets', label: 'Duvet', price: 600, unit: 'Ksh 600' },
    { key: 'twoPieceSuits', label: 'Two-Piece Suit', price: 500, unit: 'Ksh 500' },
    { key: 'threePieceSuits', label: 'Three-Piece Suit', price: 600, unit: 'Ksh 600' },
    { key: 'jackets', label: 'One-Piece Jacket', price: 150, unit: 'Ksh 150' },
    { key: 'bedsheets', label: 'One-Piece Bedsheet', price: 150, unit: 'Ksh 150' },
    { key: 'shoes', label: 'Shoes', price: 200, unit: 'Ksh 200 / pair' },
  ],
  areaItems: [
    { key: 'carpetSqFt', label: 'Carpets', price: 25, unit: 'ft²' },
  ],
};

function isFreeIroningActive() {
  return String(process.env.FREE_IRONING_PROMO).toLowerCase() === 'true';
}

function normalizeKenyanPhone(input) {
  const digits = String(input).replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if ((digits.startsWith('07') || digits.startsWith('01')) && digits.length === 10) return '254' + digits.slice(1);
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return '254' + digits;
  return null;
}

function calculateOrderTotal(payload, overrideKg = null) {
  const itemsMap = payload.items || payload || {};
  const kg = overrideKg !== null ? Number(overrideKg) : Number(payload.estimatedKg || 0);
  const ironingPieces = Number(payload.ironingPieces || 0);
  const ironingCost = isFreeIroningActive() ? 0 : ironingPieces * SHOP_CONFIG.ironingPerPiece;

  let catalogTotal = 0;
  for (const item of SHOP_CONFIG.items) {
    catalogTotal += Number(itemsMap[item.key] || 0) * item.price;
  }
  for (const area of SHOP_CONFIG.areaItems) {
    catalogTotal += Number(itemsMap[area.key] || 0) * area.price;
  }

  const subtotal = Math.round(kg * SHOP_CONFIG.regularPerKg + ironingCost + catalogTotal);
  const deliveryFee = subtotal > 0 && kg < SHOP_CONFIG.freeDeliveryMinKg
    ? SHOP_CONFIG.smallOrderDeliveryFee
    : 0;

  return { subtotal, deliveryFee, total: subtotal + deliveryFee };
}

module.exports = { SHOP_CONFIG, isFreeIroningActive, normalizeKenyanPhone, calculateOrderTotal };
