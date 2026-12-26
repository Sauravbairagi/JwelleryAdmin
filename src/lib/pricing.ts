import type { MakingChargeType, MetalRate } from "@/lib/api/types";

export interface NormalizedBreakup {
  metalRatePerGram?: number;
  metalValue?: number;
  stoneValue?: number;
  makingCharges?: number;
  subtotal?: number;
  discount?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  gstAmount?: number;
  shippingFee?: number;
  grandTotal: number;
  source: "server" | "estimate";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function num(obj: Record<string, unknown> | null, keys: string[]): number | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "" && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return undefined;
}

export function normalizePricingBreakup(raw: unknown): NormalizedBreakup | null {
  if (!isRecord(raw)) return null;

  const nested =
    (isRecord(raw.breakup) && raw.breakup) ||
    (isRecord(raw.breakdown) && raw.breakdown) ||
    (isRecord(raw.pricing) && raw.pricing) ||
    (isRecord(raw.summary) && raw.summary) ||
    raw;

  const components =
    (isRecord(nested.components) && nested.components) ||
    (isRecord(nested.details) && nested.details) ||
    (isRecord(nested.lineItems) && nested.lineItems) ||
    (isRecord(nested.priceBreakup) && nested.priceBreakup) ||
    (isRecord(nested.priceBreakdown) && nested.priceBreakdown) ||
    (isRecord(raw.priceBreakup) && raw.priceBreakup) ||
    (isRecord(raw.priceBreakdown) && raw.priceBreakdown) ||
    null;

  const gstObj =
    (isRecord(nested.gst) && nested.gst) ||
    (isRecord(nested.tax) && nested.tax) ||
    (isRecord(nested.taxes) && nested.taxes) ||
    (isRecord(nested.taxBreakup) && nested.taxBreakup) ||
    (isRecord(nested.taxBreakdown) && nested.taxBreakdown) ||
    (components && isRecord(components.gst) ? components.gst : null) ||
    (components && isRecord(components.tax) ? components.tax : null) ||
    null;

  const makingObj =
    (isRecord(nested.makingCharges) && nested.makingCharges) ||
    (isRecord(nested.making) && nested.making) ||
    (components && isRecord(components.makingCharges) ? components.makingCharges : null) ||
    null;

  const metalObj =
    (isRecord(nested.metal) && nested.metal) ||
    (components && isRecord(components.metal) ? components.metal : null) ||
    null;

  const stoneObj =
    (isRecord(nested.stone) && nested.stone) ||
    (isRecord(nested.stones) && nested.stones) ||
    (components && isRecord(components.stone) ? components.stone : null) ||
    null;

  const metalRatePerGram =
    num(nested, ["metalRatePerGram", "ratePerGram", "metalRate", "rate"]) ??
    num(metalObj, ["ratePerGram", "rate"]) ??
    num(raw, ["metalRatePerGram", "ratePerGram"]);

  const metalValue =
    num(nested, [
      "metalValue",
      "metalCost",
      "metalPrice",
      "metalAmount",
      "baseMetalValue",
      "baseMetalCost",
      "goldValue",
      "goldCost",
    ]) ??
    num(components, ["metalValue", "metalCost", "metalPrice", "metalAmount", "metal"]) ??
    num(metalObj, ["value", "amount", "cost", "total", "price"]);

  const stoneValue =
    num(nested, ["stoneValue", "stoneCost", "stonesValue", "stonePrice", "stonesAmount"]) ??
    num(components, ["stoneValue", "stoneCost", "stoneAmount", "stones"]) ??
    num(stoneObj, ["value", "amount", "cost", "total", "price"]);

  const makingCharges =
    num(nested, [
      "makingCharges",
      "makingCost",
      "makingCharge",
      "makingChargeAmount",
      "makingChargeTotal",
      "makingAmount",
      "makingTotal",
      "making",
    ]) ??
    num(components, ["makingCharges", "makingCost", "makingCharge", "makingAmount", "making"]) ??
    num(makingObj, ["amount", "total", "value", "cost"]);

  const subtotal =
    num(nested, ["subtotal", "subTotal", "taxableAmount", "taxableValue", "beforeTax", "totalBeforeTax"]) ??
    num(components, ["subtotal", "subTotal", "taxableAmount"]);

  const discount =
    num(nested, ["discount", "discountAmount", "discountTotal"]) ??
    num(components, ["discount", "discountAmount"]);

  const cgst =
    num(nested, ["cgst", "cgstAmount"]) ??
    num(gstObj, ["cgst", "cgstAmount", "cgstValue"]);
  const sgst =
    num(nested, ["sgst", "sgstAmount"]) ??
    num(gstObj, ["sgst", "sgstAmount", "sgstValue"]);
  const igst =
    num(nested, ["igst", "igstAmount"]) ??
    num(gstObj, ["igst", "igstAmount", "igstValue"]);

  const gstAmount =
    num(nested, ["gstAmount", "gstTotal", "taxAmount", "totalTax", "totalGst", "taxTotal", "gst", "tax"]) ??
    num(gstObj, ["total", "amount", "gstAmount", "totalTax", "value"]) ??
    num(components, ["gstAmount", "taxAmount", "gst", "tax"]) ??
    (cgst !== undefined || sgst !== undefined || igst !== undefined
      ? (cgst ?? 0) + (sgst ?? 0) + (igst ?? 0)
      : undefined);

  const shippingFee = num(nested, ["shippingFee", "shipping", "shippingAmount", "deliveryFee"]);

  const grandTotal =
    num(nested, [
      "grandTotal",
      "total",
      "totalAmount",
      "finalPrice",
      "payableAmount",
      "totalPrice",
      "finalAmount",
    ]) ??
    num(raw, ["grandTotal", "total", "totalAmount", "finalPrice", "payableAmount"]) ??
    (subtotal !== undefined
      ? subtotal + (gstAmount ?? 0) - (discount ?? 0) + (shippingFee ?? 0)
      : undefined);

  if (grandTotal === undefined || grandTotal <= 0) return null;

  return {
    metalRatePerGram,
    metalValue,
    stoneValue,
    makingCharges,
    subtotal,
    discount,
    cgst,
    sgst,
    igst,
    gstAmount,
    shippingFee,
    grandTotal,
    source: "server",
  };
}

export function estimateLocalBreakup(params: {
  metal: string;
  purity: string;
  netWeightGrams: number;
  makingType: MakingChargeType;
  makingValue: number;
  rates: MetalRate[];
}): NormalizedBreakup | null {
  const { metal, purity, netWeightGrams, makingType, makingValue, rates } = params;
  const matchedRate = rates.find(
    (r) =>
      r.isActive !== false &&
      String(r.metal).toLowerCase() === metal.toLowerCase() &&
      r.purity.toLowerCase() === purity.toLowerCase()
  );

  if (!matchedRate || matchedRate.ratePerGram <= 0 || netWeightGrams <= 0) {
    return null;
  }

  const metalValue = matchedRate.ratePerGram * netWeightGrams;
  let makingCharges = 0;
  if (makingType === "flat") makingCharges = makingValue;
  if (makingType === "per_gram") makingCharges = makingValue * netWeightGrams;
  if (makingType === "percentage") makingCharges = (metalValue * makingValue) / 100;

  const subtotal = metalValue + makingCharges;
  const gstAmount = subtotal * 0.03; // Standard 3% Indian jewellery GST
  const grandTotal = subtotal + gstAmount;

  return {
    metalRatePerGram: matchedRate.ratePerGram,
    metalValue,
    makingCharges,
    subtotal,
    cgst: gstAmount / 2,
    sgst: gstAmount / 2,
    gstAmount,
    grandTotal,
    source: "estimate",
  };
}
