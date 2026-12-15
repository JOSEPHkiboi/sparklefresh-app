const { normalizeKenyanPhone } = require('./pricing');

function getMpesaConfig() {
  const env = (process.env.MPESA_ENV || 'sandbox').toLowerCase();
  const isProd = env === 'production' || env === 'live';
  const baseUrl = isProd
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';

  const consumerKey = (process.env.MPESA_CONSUMER_KEY || '').trim();
  const consumerSecret = (process.env.MPESA_CONSUMER_SECRET || '').trim();

  // For Buy Goods Till in production:
  // MPESA_STORE_NUMBER = Head Office / Store Number (BusinessShortCode)
  // MPESA_TILL_NUMBER  = Actual Buy Goods Till Number (PartyB)
  const shortCode = isProd
    ? (process.env.MPESA_STORE_NUMBER || process.env.MPESA_SHORTCODE || '').trim()
    : (process.env.MPESA_SHORTCODE || '174379').trim();

  const tillNumber = isProd
    ? (process.env.MPESA_TILL_NUMBER || shortCode).trim()
    : (process.env.MPESA_TILL_NUMBER || shortCode).trim();

  const passkey = isProd
    ? (process.env.MPESA_PASSKEY || '').trim()
    : (
        process.env.MPESA_PASSKEY ||
        'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919'
      ).trim();

  const transactionType = isProd
    ? (process.env.MPESA_TRANSACTION_TYPE || 'CustomerBuyGoodsOnline').trim()
    : 'CustomerPayBillOnline';

  const callbackUrl = (process.env.MPESA_CALLBACK_URL || '').trim();

  return {
    env,
    isProd,
    baseUrl,
    consumerKey,
    consumerSecret,
    shortCode,
    tillNumber,
    passkey,
    transactionType,
    callbackUrl,
    isConfigured: Boolean(consumerKey && consumerSecret && shortCode && passkey && callbackUrl),
  };
}

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    now.getFullYear() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds())
  );
}

async function getAccessToken(cfg) {
  const auth = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString('base64');
  const res = await fetch(`${cfg.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    method: 'GET',
    headers: { Authorization: `Basic ${auth}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.errorMessage || data.error_description || 'Failed to get Daraja OAuth token');
  }
  return data.access_token;
}

async function initiateStkPush({ phone, amount, orderCode }) {
  const cfg = getMpesaConfig();
  if (!cfg.isConfigured) {
    throw new Error('M-Pesa Daraja keys or MPESA_CALLBACK_URL not configured in .env yet');
  }

  const normalizedPhone = normalizeKenyanPhone(phone);
  if (!normalizedPhone) {
    throw new Error('Enter a valid Safaricom phone number (07XX or 01XX)');
  }

  const cleanAmount = Math.max(1, Math.round(Number(amount) || 0));
  const timestamp = getTimestamp();
  const password = Buffer.from(`${cfg.shortCode}${cfg.passkey}${timestamp}`).toString('base64');
  const token = await getAccessToken(cfg);

  const payload = {
    BusinessShortCode: cfg.shortCode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: cfg.transactionType,
    Amount: cleanAmount,
    PartyA: normalizedPhone,
    PartyB: cfg.tillNumber,
    PhoneNumber: normalizedPhone,
    CallBackURL: cfg.callbackUrl,
    AccountReference: String(orderCode || 'AkiwaLaundry').slice(0, 12),
    TransactionDesc: `Laundry ${orderCode || ''}`.trim().slice(0, 13),
  };

  const res = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ResponseCode !== '0') {
    throw new Error(data.errorMessage || data.ResponseDescription || 'STK Push rejected by Safaricom');
  }

  return {
    checkoutRequestId: data.CheckoutRequestID,
    merchantRequestId: data.MerchantRequestID,
    customerMessage: data.CustomerMessage || 'Check your phone to enter your M-Pesa PIN.',
  };
}

module.exports = {
  getMpesaConfig,
  initiateStkPush,
};
