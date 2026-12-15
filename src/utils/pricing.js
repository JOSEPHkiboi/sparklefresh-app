const DEFAULT_SHOP_CONFIG = {
  businessName: 'AKIWA EXPRESS LAUNDRY',
  tagline: 'Fast, Fresh & Spotless Care.',
  codePrefix: 'AE',
  phoneDisplay: process.env.SHOP_PHONE_DISPLAY || '0793 768 322',
  whatsappNumber: process.env.WHATSAPP_NUMBER || '254793768322',
  regularPerKg: 80,
  ironingPerPiece: 100,
  freeDeliveryMinKg: 6,
  smallOrderDeliveryFee: 0,
  freeIroning: false,
  items: [
    { key: 'duvets', label: 'Duvet', price: 600, unit: 'Ksh 600', weightKg: 2.5 },
    { key: 'twoPieceSuits', label: 'Two-Piece Suit', price: 500, unit: 'Ksh 500', weightKg: 1.2 },
    { key: 'threePieceSuits', label: 'Three-Piece Suit', price: 600, unit: 'Ksh 600', weightKg: 1.5 },
    { key: 'jackets', label: 'One-Piece Jacket', price: 150, unit: 'Ksh 150', weightKg: 0.7 },
    { key: 'bedsheets', label: 'One-Piece Bedsheet', price: 150, unit: 'Ksh 150', weightKg: 0.8 },
    { key: 'shoes', label: 'Shoes', price: 200, unit: 'Ksh 200 / pair', weightKg: 0.9 },
  ],
  areaItems: [
    { key: 'carpetSqFt', label: 'Carpets', price: 25, unit: 'ft²' },
  ],
};

const SHOP_CONFIG = JSON.parse(JSON.stringify(DEFAULT_SHOP_CONFIG));

function applyPricingOverrides(saved) {
  if (!saved || typeof saved !== 'object') return;
  if (typeof saved.regularPerKg === 'number' && saved.regularPerKg >= 0) {
    SHOP_CONFIG.regularPerKg = saved.regularPerKg;
  }
  if (typeof saved.ironingPerPiece === 'number' && saved.ironingPerPiece >= 0) {
    SHOP_CONFIG.ironingPerPiece = saved.ironingPerPiece;
  }
  if (typeof saved.freeDeliveryMinKg === 'number' && saved.freeDeliveryMinKg >= 0) {
    SHOP_CONFIG.freeDeliveryMinKg = saved.freeDeliveryMinKg;
  }
  if (typeof saved.smallOrderDeliveryFee === 'number' && saved.smallOrderDeliveryFee >= 0) {
    SHOP_CONFIG.smallOrderDeliveryFee = saved.smallOrderDeliveryFee;
  }
  if (typeof saved.freeIroning === 'boolean') {
    SHOP_CONFIG.freeIroning = saved.freeIroning;
  }
  if (Array.isArray(saved.items)) {
    const incomingKeys = new Set(saved.items.map((it) => it && it.key).filter(Boolean));
    SHOP_CONFIG.items = SHOP_CONFIG.items.filter((it) => !it.custom || incomingKeys.has(it.key));
    for (const incoming of saved.items) {
      if (!incoming || !incoming.key) continue;
      const target = SHOP_CONFIG.items.find((i) => i.key === incoming.key);
      if (target) {
        if (typeof incoming.label === 'string' && incoming.label.trim()) {
          target.label = incoming.label.trim();
        }
        if (typeof incoming.price === 'number' && incoming.price >= 0) {
          target.price = incoming.price;
          target.unit = target.key === 'shoes' ? `Ksh ${incoming.price} / pair` : `Ksh ${incoming.price}`;
        }
        if (typeof incoming.weightKg === 'number' && incoming.weightKg >= 0) {
          target.weightKg = incoming.weightKg;
        }
      } else if (typeof incoming.label === 'string' && incoming.label.trim()) {
        const price = Math.max(0, Number(incoming.price || 0));
        const weightKg = Math.max(0, Number(incoming.weightKg || 0));
        SHOP_CONFIG.items.push({
          key: String(incoming.key).trim(),
          label: incoming.label.trim(),
          price,
          unit: `Ksh ${price}`,
          weightKg,
          custom: true,
        });
      }
    }
  }
  if (Array.isArray(saved.areaItems)) {
    for (const incoming of saved.areaItems) {
      const target = SHOP_CONFIG.areaItems.find((a) => a.key === incoming.key);
      if (target && typeof incoming.price === 'number' && incoming.price >= 0) {
        target.price = incoming.price;
      }
    }
  }
}

function isFreeIroningActive() {
  if (typeof SHOP_CONFIG.freeIroning === 'boolean' && SHOP_CONFIG.freeIroning) return true;
  return String(
    process.env.FREE_IRONING_PROMO || process.env.FREE_IRON_PROMO || ''
  ).toLowerCase() === 'true';
}

function normalizeKenyanPhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if ((digits.startsWith('07') || digits.startsWith('01')) && digits.length === 10) return '254' + digits.slice(1);
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return '254' + digits;
  return null;
}

function calculateOrderTotal(payload = {}, overrideKg = null) {
  const itemsMap = payload.items || payload || {};
  const kg = overrideKg !== null && overrideKg !== undefined
    ? Math.max(0, Number(overrideKg) || 0)
    : Math.max(0, Number(payload.estimatedKg || 0) || 0);
  const ironingPieces = Math.max(0, Number(payload.ironingPieces || 0) || 0);
  const ironingCost = isFreeIroningActive() ? 0 : ironingPieces * SHOP_CONFIG.ironingPerPiece;

  let itemsTotal = 0;
  let itemsWeightKg = 0;
  for (const item of SHOP_CONFIG.items) {
    const qty = Math.max(0, Number(itemsMap[item.key]) || 0);
    itemsTotal += qty * item.price;
    itemsWeightKg += qty * (item.weightKg || 0);
  }

  let areaTotal = 0;
  for (const area of SHOP_CONFIG.areaItems) {
    const qty = Math.max(0, Number(itemsMap[area.key] ?? payload[area.key]) || 0);
    areaTotal += qty * area.price;
  }

  const subtotal = Math.round(kg * SHOP_CONFIG.regularPerKg + ironingCost + itemsTotal + areaTotal);
  const effectiveWeightKg = Number((kg + itemsWeightKg).toFixed(2));
  const qualifiesFreeDelivery = effectiveWeightKg >= SHOP_CONFIG.freeDeliveryMinKg;
  const deliveryFee = qualifiesFreeDelivery ? 0 : Math.max(0, Number(SHOP_CONFIG.smallOrderDeliveryFee || 0));
  const total = subtotal + deliveryFee;

  return {
    subtotal,
    deliveryFee,
    total,
    effectiveWeightKg,
    qualifiesFreeDelivery,
  };
}

module.exports = {
  SHOP_CONFIG,
  applyPricingOverrides,
  isFreeIroningActive,
  normalizeKenyanPhone,
  calculateOrderTotal,
};
