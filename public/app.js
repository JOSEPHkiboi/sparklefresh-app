let cfg = {
  businessName: 'LAUNDRY EXPRESS',
  tagline: 'Fast, Fresh & Spotless Care.',
  phoneDisplay: '0793 768 322',
  regularPerKg: 80,
  ironingPerPiece: 100,
  freeDeliveryMinKg: 6,
  smallOrderDeliveryFee: 0,
  freeIroning: false,
  items: [],
  areaItems: [],
};

const DEFAULT_ITEM_WEIGHTS = {
  duvets: 2.5,
  twoPieceSuits: 1.2,
  threePieceSuits: 1.5,
  jackets: 0.7,
  bedsheets: 0.8,
  shoes: 0.9,
};

const state = { estimatedKg: 0, ironingPieces: 0, items: {} };
const kgInput = document.getElementById('estimatedKg');

function renderCatalog() {
  document.getElementById('brand-subtitle').textContent = `${cfg.tagline} • ${cfg.phoneDisplay}`;
  document.getElementById('kg-rate-pill').textContent = `Ksh ${cfg.regularPerKg} / kg`;
  document.getElementById('delivery-perk-badge').textContent = `🚚 Free Delivery (${cfg.freeDeliveryMinKg}+ kg)`;
  document.getElementById('res-whatsapp').textContent = `📲 Send Order on WhatsApp (${cfg.phoneDisplay})`;

  if (cfg.freeIroning) {
    document.getElementById('ironing-perk-badge').textContent = '👔 FREE Steam Ironing';
    document.getElementById('ironing-pill').textContent = 'FREE';
    document.getElementById('ironing-rate-label').textContent = 'Ksh 0 (Included with wash)';
  } else {
    document.getElementById('ironing-perk-badge').textContent = `👔 Ironing (Ksh ${cfg.ironingPerPiece}/pc)`;
    document.getElementById('ironing-pill').textContent = `Ksh ${cfg.ironingPerPiece} / pc`;
    document.getElementById('ironing-rate-label').textContent = `Ksh ${cfg.ironingPerPiece} per piece`;
  }

  document.getElementById('items-list').innerHTML = (cfg.items || []).map((item) => `
    <div class="item-row">
      <div class="item-info">
        <strong>${item.label}</strong>
        <small>${item.unit || 'Ksh ' + item.price}</small>
      </div>
      <div class="stepper">
        <button type="button" class="step-btn" onclick="updateItem('${item.key}', -1)">−</button>
        <span class="step-val" id="val-${item.key}">${state.items[item.key] || 0}</span>
        <button type="button" class="step-btn" onclick="updateItem('${item.key}', 1)">+</button>
      </div>
    </div>
  `).join('');

  document.getElementById('area-items-list').innerHTML = (cfg.areaItems || []).map((area) => `
    <div class="form-group" style="margin-bottom:8px;">
      <label for="area-${area.key}">${area.label} (Ksh ${area.price} / ${area.unit})</label>
      <input type="number" id="area-${area.key}" min="0" max="500" step="1" value="${state.items[area.key] || 0}" oninput="updateArea('${area.key}', this.value)" />
    </div>
  `).join('');
}

window.updateIroning = (delta) => {
  state.ironingPieces = Math.min(99, Math.max(0, state.ironingPieces + delta));
  document.getElementById('val-ironingPieces').textContent = state.ironingPieces;
  recalculate();
};

window.updateItem = (key, delta) => {
  state.items[key] = Math.min(99, Math.max(0, (state.items[key] || 0) + delta));
  document.getElementById(`val-${key}`).textContent = state.items[key];
  recalculate();
};

window.updateArea = (key, val) => {
  state.items[key] = Math.max(0, Number(val) || 0);
  recalculate();
};

function recalculate() {
  state.estimatedKg = Math.max(0, Number(kgInput.value) || 0);
  const ironingCost = cfg.freeIroning ? 0 : state.ironingPieces * cfg.ironingPerPiece;
  let itemsTotal = 0;
  let itemsWeightKg = 0;

  for (const item of cfg.items || []) {
    const qty = state.items[item.key] || 0;
    itemsTotal += qty * item.price;
    const w = item.weightKg ?? DEFAULT_ITEM_WEIGHTS[item.key] ?? 0;
    itemsWeightKg += qty * w;
  }
  for (const area of cfg.areaItems || []) {
    itemsTotal += (state.items[area.key] || 0) * area.price;
  }

  const subtotal = Math.round(state.estimatedKg * cfg.regularPerKg + ironingCost + itemsTotal);
  const minKg = Number(cfg.freeDeliveryMinKg || 6);
  const effectiveWeightKg = +(state.estimatedKg + itemsWeightKg).toFixed(1);
  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  document.getElementById('grand-total').textContent = `Ksh ${total.toLocaleString()}`;
  const deliveryLabel = document.getElementById('delivery-label');
  const deliveryHint = document.getElementById('delivery-hint');

  if (subtotal === 0) {
    deliveryLabel.textContent = 'Select items above';
    deliveryHint.innerHTML = `Combine <strong>${minKg}+ kg</strong> (e.g. 4 kg clothes + 1 duvet) for <strong>FREE Pick-Up & Delivery</strong>.`;
  } else if (effectiveWeightKg < minKg) {
    const neededKg = Math.max(0, +(minKg - effectiveWeightKg).toFixed(1));
    deliveryLabel.textContent = `Ksh 0 delivery • ${effectiveWeightKg} kg load`;
    deliveryHint.innerHTML = `Add <strong>${neededKg} kg</strong> (or a duvet/items) to reach our <strong>${minKg}+ kg</strong> FREE Pick-Up & Delivery target!`;
  } else {
    deliveryLabel.textContent = `🚚 FREE Pick-Up & Delivery (${minKg}+ kg)`;
    deliveryHint.innerHTML = `🎉 <strong>FREE Pick-Up & Delivery unlocked (${effectiveWeightKg} kg load)!</strong>`;
  }
}

document.querySelectorAll('.chip').forEach((btn) => {
  btn.addEventListener('click', () => { kgInput.value = btn.dataset.kg; recalculate(); });
});
kgInput.addEventListener('input', recalculate);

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

async function parseJsonSafe(res) {
  const raw = await res.text();
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Server error (${res.status}). Please retry in a moment.`);
  }
}

document.getElementById('booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  errBox.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Booking...';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        estimatedKg: state.estimatedKg,
        ironingPieces: state.ironingPieces,
        items: state.items,
        customerName: document.getElementById('customerName').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        hostelOrBuilding: document.getElementById('hostelOrBuilding').value.trim(),
        roomNumber: document.getElementById('roomNumber').value.trim(),
        pickupWindow: document.getElementById('pickupWindow').value,
        notes: document.getElementById('notes').value.trim() || undefined,
      }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || 'Could not submit order');

    localStorage.setItem('le_last_code', data.order.order_code);
    document.getElementById('res-code').textContent = data.order.order_code;
    document.getElementById('res-code-text').textContent = data.order.order_code;
    document.getElementById('res-whatsapp').href = (data.whatsappUrl || '').replace('https://wa.me/', 'https://api.whatsapp.com/send?phone=').replace('?text=', '&text=');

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
  state.estimatedKg = 0; state.ironingPieces = 0; state.items = {};
  kgInput.value = 0;
  document.getElementById('val-ironingPieces').textContent = '0';
  renderCatalog();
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
  { key: 'OUT_FOR_DELIVERY', label: '5. Out for Delivery' },
  { key: 'DELIVERED', label: '6. Delivered' },
];

async function lookupOrder(code) {
  const errBox = document.getElementById('track-error');
  const resBox = document.getElementById('track-result');
  errBox.classList.add('hidden'); resBox.classList.add('hidden');
  if (!code) return;
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(code)}`);
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || 'Order not found');
    const o = data.order;
    document.getElementById('tr-customer').textContent = `${o.order_code} • ${o.customer_name}`;
    document.getElementById('tr-payment').textContent = o.payment_status;
    document.getElementById('tr-meta').textContent = `${o.hostel_or_building}, Room ${o.room_number} • Pickup: ${o.pickup_window}`;
    const kgText = o.actual_kg !== null ? `Weighed: ${o.actual_kg} kg` : `Est: ${o.estimated_kg} kg`;
    document.getElementById('tr-bill').textContent = `Total: Ksh ${o.final_total} (${kgText})`;
    const currentIdx = ORDERED_STAGES.findIndex((s) => s.key === o.status);
    document.getElementById('tr-steps').innerHTML = ORDERED_STAGES.map((stage, idx) => {
      let cls = 'status-step', badge = '';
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

document.getElementById('track-btn').addEventListener('click', () => lookupOrder(document.getElementById('track-code-input').value.trim()));
const savedCode = localStorage.getItem('le_last_code');
if (savedCode) document.getElementById('track-code-input').value = savedCode;

fetch('/api/config').then((r) => r.json()).then((data) => {
  cfg = { ...cfg, ...data };
  renderCatalog();
  recalculate();
});
