let cfg = {
  businessName: 'AKIWA EXPRESS LAUNDRY',
  tagline: 'Fast, Fresh & Spotless Care.',
  phoneDisplay: '0793 768 322',
  whatsappNumber: '254793768322',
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
let lastWhatsappMessage = '';
function copyTextSync(text) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  try { document.execCommand('copy'); } catch (_) {}
  document.body.removeChild(ta);
}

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

async function reverseGeocode(lat, lng) {
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    if (nomRes.ok) {
      const data = await nomRes.json();
      const a = data.address || {};
      const neighbourhood = a.neighbourhood || a.suburb || a.quarter || a.residential || a.village || '';
      const town = a.town || a.city || a.municipality || a.county || '';
      const areaParts = [...new Set([neighbourhood, town].filter(Boolean))];
      const buildingOrRoad = [a.building || a.amenity || a.apartments, a.road].filter(Boolean).join(', ');
      if (areaParts.length || buildingOrRoad) {
        return {
          area: areaParts.join(', ') || data.display_name?.split(',').slice(0, 2).join(',').trim() || '',
          buildingOrRoad,
        };
      }
    }
  } catch (_) {}

  try {
    const bdcRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    );
    if (bdcRes.ok) {
      const b = await bdcRes.json();
      const areaParts = [...new Set([b.locality, b.city, b.principalSubdivision].filter(Boolean))];
      return {
        area: areaParts.slice(0, 2).join(', '),
        buildingOrRoad: '',
      };
    }
  } catch (_) {}

  return { area: `${lat}, ${lng}`, buildingOrRoad: '' };
}

function detectExactLocation(silent = false) {
  const pinBtn = document.getElementById('pin-location-btn');
  const statusEl = document.getElementById('pin-status');
  const hiddenPin = document.getElementById('pinnedMapUrl');
  const areaInput = document.getElementById('areaLocation');
  const buildingInput = document.getElementById('hostelOrBuilding');
  const roomInput = document.getElementById('roomNumber');

  if (!navigator.geolocation) {
    if (!silent) statusEl.textContent = 'GPS not supported on this browser. Please type your area above.';
    return;
  }

  pinBtn.disabled = true;
  pinBtn.textContent = '📍 Detecting Exact Location...';

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const acc = Math.round(pos.coords.accuracy || 0);
      const mapUrl = `https://maps.google.com/?q=${lat},${lng}`;
      hiddenPin.value = mapUrl;

      const resolved = await reverseGeocode(lat, lng);
      if (resolved.area) areaInput.value = resolved.area;
      if (resolved.buildingOrRoad && !buildingInput.value.trim()) {
        buildingInput.value = resolved.buildingOrRoad;
      }

      pinBtn.disabled = false;
      pinBtn.style.background = '#198754';
      pinBtn.textContent = '✅ Exact Location Captured (Tap to Refresh)';
      statusEl.innerHTML = `Location filled (~${acc}m accuracy) • <a href="${mapUrl}" target="_blank" rel="noopener">Open Google Maps Pin</a>`;

      if (!silent) {
        if (!buildingInput.value.trim()) buildingInput.focus();
        else if (!roomInput.value.trim()) roomInput.focus();
      }
    },
    (err) => {
      pinBtn.disabled = false;
      pinBtn.textContent = '📍 Use My Exact Current Location';
      if (!silent) {
        statusEl.textContent = `Could not auto-detect (${err.message}). Enable Location/GPS in phone settings and tap again.`;
      }
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

const pinBtn = document.getElementById('pin-location-btn');
if (pinBtn) {
  pinBtn.addEventListener('click', () => detectExactLocation(false));
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then((perm) => {
      if (perm.state === 'granted') detectExactLocation(true);
    }).catch(() => {});
  }
}

function buildWhatsappMessage({ order, customerName, phone, areaLocation, hostelOrBuilding, roomNumber, pinnedMapUrl, pickupWindow, notes }) {
  const summaryParts = [];
  if (state.estimatedKg > 0) summaryParts.push(`${state.estimatedKg} kg regular wash`);
  if (state.ironingPieces > 0) summaryParts.push(`${state.ironingPieces} pc steam ironing`);
  for (const item of cfg.items || []) {
    const qty = state.items[item.key] || 0;
    if (qty > 0) summaryParts.push(`${qty}x ${item.label}`);
  }
  for (const area of cfg.areaItems || []) {
    const qty = state.items[area.key] || 0;
    if (qty > 0) summaryParts.push(`${qty} ${area.unit} ${area.label}`);
  }

  const lines = [
    `*AKIWA EXPRESS LAUNDRY ORDER: ${order.order_code}*`,
    `Name: ${customerName}`,
    `Phone: ${phone}`,
    `Area: ${areaLocation}`,
    `Building / Road: ${hostelOrBuilding}`,
    `Room / House No: ${roomNumber}`,
  ];
  if (pinnedMapUrl) { const coords = pinnedMapUrl.split("q=")[1] || ""; lines.push(coords ? `GPS Coords: ${coords}` : `GPS Pin Attached`); }
  lines.push(`Pick-Up Time: ${pickupWindow}`);
  if (summaryParts.length) lines.push(`Items: ${summaryParts.join(', ')}`);
  if (notes) lines.push(`Notes: ${notes}`);
  lines.push(`Est. Total: Ksh ${Number(order.final_total || 0).toLocaleString()}`);
  return lines.join('\n');
}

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

  const customerName = document.getElementById('customerName').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const areaLocation = document.getElementById('areaLocation').value.trim();
  const buildingRaw = document.getElementById('hostelOrBuilding').value.trim();
  const roomNumber = document.getElementById('roomNumber').value.trim();
  const pinnedMapUrl = (document.getElementById('pinnedMapUrl')?.value || '').trim();
  const pickupWindow = document.getElementById('pickupWindow').value;
  const notesRaw = document.getElementById('notes').value.trim();

  const combinedLocation = areaLocation ? `${areaLocation} — ${buildingRaw}` : buildingRaw;
  const combinedNotes = [notesRaw, pinnedMapUrl ? `Map Pin: ${pinnedMapUrl}` : ''].filter(Boolean).join(' | ');

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        estimatedKg: state.estimatedKg,
        ironingPieces: state.ironingPieces,
        items: state.items,
        customerName,
        phone,
        hostelOrBuilding: combinedLocation,
        roomNumber,
        pickupWindow,
        notes: combinedNotes || undefined,
      }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.error || 'Could not submit order');

    localStorage.setItem('le_last_code', data.order.order_code);
    document.getElementById('res-code').textContent = data.order.order_code;
    document.getElementById('res-code-text').textContent = data.order.order_code;

    lastWhatsappMessage = buildWhatsappMessage({
      order: data.order,
      customerName,
      phone,
      areaLocation,
      hostelOrBuilding: buildingRaw,
      roomNumber,
      pinnedMapUrl,
      pickupWindow,
      notes: notesRaw,
    });

    if (typeof setupMpesaBox === 'function' && data.order) setupMpesaBox(data.order);
    const previewEl = document.getElementById('res-whatsapp-preview');
    if (previewEl) previewEl.textContent = lastWhatsappMessage;

    const waDigits = String(cfg.whatsappNumber || '254793768322').replace(/\D/g, '');
    const encodedMsg = encodeURIComponent(lastWhatsappMessage);
    const waUrl = `https://wa.me/${waDigits}?text=${encodedMsg}`;

    const debugEl = document.getElementById('wa-debug-url');
    if (debugEl) debugEl.textContent = waUrl;

    const waBtn = document.getElementById('res-whatsapp');
    waBtn.setAttribute('target', '_blank');
    waBtn.setAttribute('rel', 'noopener');
    waBtn.href = waUrl;
    waBtn.onclick = () => {
      if (typeof copyTextSync === 'function') copyTextSync(lastWhatsappMessage);
    };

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

const copyBtn = document.getElementById('copy-whatsapp-btn');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    if (!lastWhatsappMessage) return;
    try {
      copyTextSync(lastWhatsappMessage);
      copyBtn.textContent = '✅ Copied! Paste in WhatsApp';
      setTimeout(() => { copyBtn.textContent = '📋 Copy Order Details'; }, 2500);
    } catch {
      copyBtn.textContent = 'Select & copy the box above';
    }
  });
}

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
    mountTrackMpesa(o);
    resBox.classList.remove('hidden');
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  }
}

document.getElementById('track-btn').addEventListener('click', () => lookupOrder(document.getElementById('track-code-input').value.trim()));
const savedCode = localStorage.getItem('le_last_code');
if (savedCode) document.getElementById('track-code-input').value = savedCode;


let activeOrderCode = "";
function setupMpesaBox(order) {
  if (!order) return;
  activeOrderCode = order.order_code || "";
  const tillEl = document.getElementById("mpesa-till-num");
  if (tillEl) tillEl.textContent = cfg.tillNumber || "4812830";
  const phoneEl = document.getElementById("mpesa-stk-phone");
  if (phoneEl && order.phone) phoneEl.value = order.phone;
  const msgEl = document.getElementById("mpesa-stk-msg");
  if (msgEl) {
    msgEl.textContent = order.payment_status === "PAID"
      ? "✅ Paid" + (order.mpesa_receipt ? " (" + order.mpesa_receipt + ")" : "")
      : "";
  }
}

const stkBtn = document.getElementById("mpesa-stk-btn");
if (stkBtn) {
  stkBtn.addEventListener("click", async () => {
    const msgEl = document.getElementById("mpesa-stk-msg");
    const phone = document.getElementById("mpesa-stk-phone").value.trim();
    if (!activeOrderCode) return;
    stkBtn.disabled = true;
    stkBtn.textContent = "Sending...";
    msgEl.textContent = "";
    try {
      const res = await fetch("/api/mpesa/stkpush", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode: activeOrderCode, phone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send M-Pesa prompt");
      msgEl.textContent = "📲 " + data.message;
    } catch (err) {
      msgEl.textContent = "⚠️ " + err.message;
    } finally {
      stkBtn.disabled = false;
      stkBtn.textContent = "Send Prompt";
    }
  });
}

const manualBtn = document.getElementById("mpesa-manual-btn");
if (manualBtn) {
  manualBtn.addEventListener("click", async () => {
    const msgEl = document.getElementById("mpesa-stk-msg");
    const receipt = document.getElementById("mpesa-manual-code").value.trim();
    if (!activeOrderCode || !receipt) return;
    manualBtn.disabled = true;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrderCode)}/receipt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save receipt code");
      msgEl.textContent = "✅ Receipt " + data.order.mpesa_receipt + " saved for staff verification.";
    } catch (err) {
      msgEl.textContent = "⚠️ " + err.message;
    } finally {
      manualBtn.disabled = false;
    }
  });
}


function mountTrackMpesa(order) {
  const slot = document.getElementById("track-mpesa-slot");
  if (!slot || !order) return;
  if (order.payment_status === "PAID") {
    slot.innerHTML = `<div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:10px;margin-top:10px;font-size:0.85rem;color:#166534;">✅ Payment Confirmed${order.mpesa_receipt ? " • Receipt: <strong>" + order.mpesa_receipt + "</strong>" : ""}</div>`;
    return;
  }
  const till = cfg.tillNumber || "4812830";
  slot.innerHTML = `
    <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:12px; padding:12px; margin-top:12px;">
      <div style="font-weight:700; color:#166534; font-size:0.95rem; margin-bottom:4px;">💳 Complete Payment via M-Pesa</div>
      <div style="font-size:0.82rem; color:#14532d; margin-bottom:8px;">
        Buy Goods Till: <strong>${till}</strong> • Amount: <strong>Ksh ${order.final_total}</strong>
      </div>
      <div style="display:flex; gap:8px; margin-bottom:8px;">
        <input type="tel" id="tr-mpesa-phone" value="${order.phone || ""}" placeholder="07XXXXXXXX" style="flex:1; padding:8px 10px; border:1px solid #bbf7d0; border-radius:8px;" />
        <button type="button" id="tr-mpesa-stk-btn" class="btn-primary" style="background:#16a34a; white-space:nowrap;">Send Prompt</button>
      </div>
      <div id="tr-mpesa-msg" style="font-size:0.8rem; color:#166534; margin-bottom:6px;">${order.mpesa_receipt ? "⏳ Receipt " + order.mpesa_receipt + " submitted (awaiting staff verification)" : ""}</div>
      <details style="font-size:0.82rem; color:#14532d;">
        <summary style="cursor:pointer; font-weight:600;">Paid Till ${till} manually? Enter M-Pesa Code</summary>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <input type="text" id="tr-mpesa-code" placeholder="e.g. SL48K92P1Q" style="flex:1; padding:8px 10px; border:1px solid #bbf7d0; border-radius:8px; text-transform:uppercase;" />
          <button type="button" id="tr-mpesa-manual-btn" class="btn-secondary" style="white-space:nowrap;">Save Code</button>
        </div>
      </details>
    </div>`;

  document.getElementById("tr-mpesa-stk-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const msgEl = document.getElementById("tr-mpesa-msg");
    const phone = document.getElementById("tr-mpesa-phone").value.trim();
    btn.disabled = true;
    btn.textContent = "Sending...";
    try {
      const res = await fetch("/api/mpesa/stkpush", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode: order.order_code, phone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send M-Pesa prompt");
      msgEl.textContent = "📲 " + data.message;
    } catch (err) {
      msgEl.textContent = "⚠️ " + err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = "Send Prompt";
    }
  });

  document.getElementById("tr-mpesa-manual-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const msgEl = document.getElementById("tr-mpesa-msg");
    const receipt = document.getElementById("tr-mpesa-code").value.trim();
    if (!receipt) return;
    btn.disabled = true;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.order_code)}/receipt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save receipt code");
      msgEl.textContent = "✅ Receipt " + data.order.mpesa_receipt + " saved for staff verification.";
    } catch (err) {
      msgEl.textContent = "⚠️ " + err.message;
    } finally {
      btn.disabled = false;
    }
  });
}

fetch('/api/config?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((data) => {
  cfg = { ...cfg, ...data };
  renderCatalog();
  recalculate();
});


if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  });
}

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const banner = document.getElementById('pwa-install-banner');
  if (banner) banner.style.display = 'flex';
});

const pwaInstallBtn = document.getElementById('pwa-install-btn');
if (pwaInstallBtn) {
  pwaInstallBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.style.display = 'none';
  });
}

window.addEventListener('appinstalled', () => {
  const banner = document.getElementById('pwa-install-banner');
  if (banner) banner.style.display = 'none';
});
