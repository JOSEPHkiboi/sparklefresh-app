const ITEM_CATALOG = [
  { key: 'duvets', label: 'Duvets', price: 500, unit: 'Ksh 500' },
  { key: 'blankets', label: 'Blankets', price: 350, unit: 'Ksh 350' },
  { key: 'suits', label: 'Suits', price: 400, unit: 'Ksh 400' },
  { key: 'coatsJackets', label: 'Coats / Jackets', price: 150, unit: 'Ksh 150' },
  { key: 'bedsheets', label: 'Bedsheets', price: 150, unit: 'Ksh 150' },
  { key: 'bedCovers', label: 'Bed Covers', price: 150, unit: 'Ksh 150' },
  { key: 'whiteShoes', label: 'White Shoes', price: 150, unit: 'Ksh 150 / pair' },
  { key: 'colouredShoes', label: 'Other Coloured Shoes', price: 100, unit: 'Ksh 100 / pair' },
];

const state = {
  estimatedKg: 0,
  ironingPieces: 0,
  coatsJackets: 0,
  suits: 0,
  duvets: 0,
  blankets: 0,
  bedsheets: 0,
  bedCovers: 0,
  whiteShoes: 0,
  colouredShoes: 0,
  carpetSqFt: 0,
};

let janFreeIroning = true;

const itemsList = document.getElementById('items-list');
const kgInput = document.getElementById('estimatedKg');
const carpetInput = document.getElementById('carpetSqFt');

function renderItems() {
  itemsList.innerHTML = ITEM_CATALOG.map((item) => `
    <div class="item-row">
      <div class="item-info">
        <strong>${item.label}</strong>
        <small>${item.unit}</small>
      </div>
      <div class="stepper">
        <button type="button" class="step-btn" onclick="updateCount('${item.key}', -1)">−</button>
        <span class="step-val" id="val-${item.key}">0</span>
        <button type="button" class="step-btn" onclick="updateCount('${item.key}', 1)">+</button>
      </div>
    </div>
  `).join('');
}

window.updateCount = function (key, delta) {
  const maxVal = key === 'ironingPieces' && janFreeIroning ? 15 : 99;
  state[key] = Math.min(maxVal, Math.max(0, (state[key] || 0) + delta));
  document.getElementById(`val-${key}`).textContent = state[key];
  recalculate();
};

function recalculate() {
  state.estimatedKg = Math.max(0, Number(kgInput.value) || 0);
  state.carpetSqFt = Math.max(0, Number(carpetInput.value) || 0);

  const ironingCost = janFreeIroning ? 0 : state.ironingPieces * 20;

  const subtotal = Math.round(
    state.estimatedKg * 69 +
    state.coatsJackets * 150 +
    state.suits * 400 +
    state.duvets * 500 +
    state.blankets * 350 +
    state.bedsheets * 150 +
    state.bedCovers * 150 +
    state.whiteShoes * 150 +
    state.colouredShoes * 100 +
    state.carpetSqFt * 20 +
    ironingCost
  );

  const deliveryFee = subtotal > 0 && subtotal < 250 ? 50 : 0;
  const total = subtotal + deliveryFee;

  document.getElementById('grand-total').textContent = `Ksh ${total.toLocaleString()}`;
  const deliveryLabel = document.getElementById('delivery-label');
  const deliveryHint = document.getElementById('delivery-hint');
  const ironNote = document.getElementById('ironing-promo-note');

  if (janFreeIroning) {
    ironNote.innerHTML = state.ironingPieces > 0
      ? `🎁 <strong>Jan Launch Promo Applied:</strong> ${state.ironingPieces} pcs ironed <strong>FREE</strong> (You save Ksh ${state.ironingPieces * 20})!`
      : '🎉 <strong>January Grand Opening Offer:</strong> FREE steam ironing with any paid wash (up to 15 pcs/order). Standard rate Ksh 20/pc from Feb 1.';
  } else {
    ironNote.innerHTML = `Standard steam ironing rate: <strong>Ksh 20 / piece</strong> (${state.ironingPieces} pcs = Ksh ${ironingCost}).`;
  }

  if (subtotal === 0) {
    deliveryLabel.textContent = 'Select items above';
    deliveryHint.innerHTML = 'Add <strong>Ksh 250+</strong> of laundry to unlock <strong>FREE Pick-Up & Delivery</strong>.';
  } else if (deliveryFee > 0) {
    deliveryLabel.textContent = `Subtotal Ksh ${subtotal} + Ksh 50 delivery`;
    deliveryHint.innerHTML = `Add <strong>Ksh ${250 - subtotal}</strong> more to save the Ksh 50 delivery fee!`;
  } else {
    deliveryLabel.textContent = '🚚 FREE Pick-Up & Delivery';
    deliveryHint.innerHTML = '🎉 <strong>FREE Pick-Up & Delivery unlocked!</strong>';
  }
}

async function syncConfig() {
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();
    janFreeIroning = Boolean(cfg.janFreeIroning);
    if (!janFreeIroning) {
      document.getElementById('ironing-perk-badge').textContent = '👔 Steam Ironing (Ksh 20/pc)';
      document.getElementById('ironing-pill').textContent = 'Ksh 20 / pc';
      document.getElementById('ironing-rate-label').textContent = 'Ksh 20 per piece';
    }
    recalculate();
  } catch (_) {}
}

document.querySelectorAll('.chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    kgInput.value = btn.dataset.kg;
    recalculate();
  });
});

kgInput.addEventListener('input', recalculate);
carpetInput.addEventListener('input', recalculate);

document.querySelectorAll('.tab-btn[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn[data-tab]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const isBook = btn.dataset.tab === 'book';
    document.getElementById('tab-book').classList.toggle('hidden', !isBook);
    document.getElementById('tab-track').classList.toggle('hidden', isBook);
    document.getElementById('sticky-checkout').classList.toggle('hidden', !isBook);
  });
});

document.getElementById('booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  errBox.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Booking...';

  const payload = {
    ...state,
    customerName: document.getElementById('customerName').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    hostelOrBuilding: document.getElementById('hostelOrBuilding').value.trim(),
    roomNumber: document.getElementById('roomNumber').value.trim(),
    pickupWindow: document.getElementById('pickupWindow').value,
    notes: document.getElementById('notes').value.trim() || undefined,
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not submit order');

    localStorage.setItem('sf_last_code', data.order.order_code);
    document.getElementById('res-code').textContent = data.order.order_code;
    document.getElementById('res-code-text').textContent = data.order.order_code;
    document.getElementById('res-whatsapp').href = data.whatsappUrl;

    document.getElementById('booking-form').classList.add('hidden');
    document.getElementById('sticky-checkout').classList.add('hidden');
    document.getElementById('order-success').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Book Pickup →';
  }
});

document.getElementById('new-order-btn').addEventListener('click', () => {
  Object.keys(state).forEach((k) => { state[k] = 0; });
  kgInput.value = 0;
  carpetInput.value = 0;
  document.getElementById('val-ironingPieces').textContent = '0';
  renderItems();
  recalculate();
  document.getElementById('order-success').classList.add('hidden');
  document.getElementById('booking-form').classList.remove('hidden');
  document.getElementById('sticky-checkout').classList.remove('hidden');
});

const ORDERED_STAGES = [
  { key: 'PENDING_PICKUP', label: '1. Pickup Scheduled' },
  { key: 'PICKED_UP', label: '2. Collected & Weighed' },
  { key: 'WASHING', label: '3. Washing in Machine' },
  { key: 'DRYING_IRONING', label: '4. Drying & Ironing' },
  { key: 'OUT_FOR_DELIVERY', label: '5. Out for Hostel Delivery' },
  { key: 'DELIVERED', label: '6. Delivered' },
];

async function lookupOrder(code) {
  const errBox = document.getElementById('track-error');
  const resBox = document.getElementById('track-result');
  errBox.classList.add('hidden');
  resBox.classList.add('hidden');

  if (!code) return;
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(code)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Order not found');

    const o = data.order;
    document.getElementById('tr-customer').textContent = `${o.order_code} • ${o.customer_name}`;
    document.getElementById('tr-payment').textContent = o.payment_status;
    document.getElementById('tr-meta').textContent = `${o.hostel_or_building}, Room ${o.room_number} • Pickup: ${o.pickup_window}`;
    const kgText = o.actual_kg !== null ? `Weighed: ${o.actual_kg} kg` : `Est: ${o.estimated_kg} kg`;
    document.getElementById('tr-bill').textContent = `Total: Ksh ${o.final_total} (${kgText})`;

    const currentIdx = ORDERED_STAGES.findIndex((s) => s.key === o.status);
    document.getElementById('tr-steps').innerHTML = ORDERED_STAGES.map((stage, idx) => {
      let cls = 'status-step';
      let badge = '';
      if (idx < currentIdx) { cls += ' done'; badge = '✓'; }
      else if (idx === currentIdx) { cls += ' current'; badge = 'NOW'; }
      return `<div class="${cls}"><span>${stage.label}</span><span>${badge}</span></div>`;
    }).join('');

    resBox.classList.remove('hidden');
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  }
}

document.getElementById('track-btn').addEventListener('click', () => {
  lookupOrder(document.getElementById('track-code-input').value.trim());
});

const savedCode = localStorage.getItem('sf_last_code');
if (savedCode) document.getElementById('track-code-input').value = savedCode;

renderItems();
recalculate();
syncConfig();
