const RATES = {
  regularKg: 80,
  ironingPiece: 100,
  duvet: 600,
  suitTwoPiece: 500,
  suitThreePiece: 600,
  jacket: 150,
  bedsheet: 150,
  shoesPair: 200,
  carpetSqFt: 25
};

const ITEM_WEIGHT_KG = {
  duvet: 2.5,
  suitTwoPiece: 1.2,
  suitThreePiece: 1.5,
  jacket: 0.7,
  bedsheet: 0.8,
  shoesPair: 0.9
};

const FREE_DELIVERY_MIN_KG = 6;

function calculateOrderTotal(input = {}) {
  const regularKg = Math.max(0, Number(input.regularKg ?? input.estimatedKg ?? 0) || 0);
  const ironingPieces = Math.max(0, Math.floor(Number(input.ironingPieces ?? 0) || 0));
  const items = input.items || {};

  const duvetQty = Math.max(0, Math.floor(Number(items.duvet ?? 0) || 0));
  const suitTwoPieceQty = Math.max(0, Math.floor(Number(items.suitTwoPiece ?? 0) || 0));
  const suitThreePieceQty = Math.max(0, Math.floor(Number(items.suitThreePiece ?? 0) || 0));
  const jacketQty = Math.max(0, Math.floor(Number(items.jacket ?? 0) || 0));
  const bedsheetQty = Math.max(0, Math.floor(Number(items.bedsheet ?? 0) || 0));
  const shoesPairQty = Math.max(0, Math.floor(Number(items.shoesPair ?? 0) || 0));
  const carpetSqFt = Math.max(0, Number(input.carpetSqFt ?? items.carpetSqFt ?? 0) || 0);

  const regularSubtotal = regularKg * RATES.regularKg;
  const ironingSubtotal = ironingPieces * RATES.ironingPiece;
  const itemsSubtotal =
    duvetQty * RATES.duvet +
    suitTwoPieceQty * RATES.suitTwoPiece +
    suitThreePieceQty * RATES.suitThreePiece +
    jacketQty * RATES.jacket +
    bedsheetQty * RATES.bedsheet +
    shoesPairQty * RATES.shoesPair +
    carpetSqFt * RATES.carpetSqFt;

  const subtotal = regularSubtotal + ironingSubtotal + itemsSubtotal;

  const effectiveWeightKg =
    regularKg +
    duvetQty * ITEM_WEIGHT_KG.duvet +
    suitTwoPieceQty * ITEM_WEIGHT_KG.suitTwoPiece +
    suitThreePieceQty * ITEM_WEIGHT_KG.suitThreePiece +
    jacketQty * ITEM_WEIGHT_KG.jacket +
    bedsheetQty * ITEM_WEIGHT_KG.bedsheet +
    shoesPairQty * ITEM_WEIGHT_KG.shoesPair;

  // Never charge a penalty fee below the threshold; free pickup & delivery unlocks at 6+ kg combined load
  const deliveryFee = 0;
  const qualifiesFreeDelivery = effectiveWeightKg >= FREE_DELIVERY_MIN_KG;
  const totalAmount = subtotal + deliveryFee;

  return {
    regularKg,
    ironingPieces,
    carpetSqFt,
    effectiveWeightKg: Number(effectiveWeightKg.toFixed(2)),
    freeDeliveryMinKg: FREE_DELIVERY_MIN_KG,
    qualifiesFreeDelivery,
    subtotal,
    deliveryFee,
    totalAmount
  };
}

module.exports = {
  RATES,
  ITEM_WEIGHT_KG,
  FREE_DELIVERY_MIN_KG,
  calculateOrderTotal
};
