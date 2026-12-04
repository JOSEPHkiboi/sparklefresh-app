const RATES = {
  regularPerKg: 69,
  coatsJackets: 150,
  suits: 400,
  duvets: 500,
  blankets: 350,
  bedsheets: 150,
  bedCovers: 150,
  whiteShoes: 150,
  colouredShoes: 100,
  carpetPerSqFt: 20,
  ironingPerPiece: 20,
};

const FREE_DELIVERY_THRESHOLD = 250;
const SMALL_ORDER_DELIVERY_FEE = 50;

function isJanFreeIroning() {
  return String(process.env.JAN_FREE_IRONING).toLowerCase() === 'true';
}

function normalizeKenyanPhone(input) {
  const digits = String(input).replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if ((digits.startsWith('07') || digits.startsWith('01')) && digits.length === 10) {
    return '254' + digits.slice(1);
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return '254' + digits;
  }
  return null;
}

function calculateOrderTotal(items, overrideKg = null) {
  const kg = overrideKg !== null ? Number(overrideKg) : Number(items.estimatedKg || 0);
  const ironingCost = isJanFreeIroning()
    ? 0
    : Number(items.ironingPieces || 0) * RATES.ironingPerPiece;

  const subtotal = Math.round(
    kg * RATES.regularPerKg +
    Number(items.coatsJackets || 0) * RATES.coatsJackets +
    Number(items.suits || 0) * RATES.suits +
    Number(items.duvets || 0) * RATES.duvets +
    Number(items.blankets || 0) * RATES.blankets +
    Number(items.bedsheets || 0) * RATES.bedsheets +
    Number(items.bedCovers || 0) * RATES.bedCovers +
    Number(items.whiteShoes || 0) * RATES.whiteShoes +
    Number(items.colouredShoes || 0) * RATES.colouredShoes +
    Number(items.carpetSqFt || 0) * RATES.carpetPerSqFt +
    ironingCost
  );

  const deliveryFee = subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD
    ? SMALL_ORDER_DELIVERY_FEE
    : 0;

  return { subtotal, deliveryFee, total: subtotal + deliveryFee };
}

module.exports = { RATES, isJanFreeIroning, normalizeKenyanPhone, calculateOrderTotal };
