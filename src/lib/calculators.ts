export interface ServiceTier {
  id?: string;
  tierName: string;
  minQty: number | string;
  maxQty: number | string | null;
  pricePerUnit: number | string;
}

export function calculateBannerPrice(params: {
  length: number;
  width: number;
  unit: 'cm' | 'm';
  pricePerM2: number;
  qty?: number;
  finishingFee?: number;
  designFee?: number;
  discount?: number;
}) {
  const qty = Math.max(1, Number(params.qty || 1));
  const len = Math.max(0, Number(params.length || 0));
  const wid = Math.max(0, Number(params.width || 0));
  const lengthM = params.unit === 'cm' ? len / 100 : len;
  const widthM = params.unit === 'cm' ? wid / 100 : wid;
  const areaM2 = Number((lengthM * widthM).toFixed(4));
  const unitPricePerPrint = Math.round(areaM2 * Number(params.pricePerM2 || 0));
  const baseTotal = unitPricePerPrint * qty;
  const total = Math.max(
    0,
    baseTotal + Number(params.designFee || 0) + Number(params.finishingFee || 0) - Number(params.discount || 0)
  );

  return {
    lengthM: Number(lengthM.toFixed(2)),
    widthM: Number(widthM.toFixed(2)),
    areaM2,
    totalAreaM2: Number((areaM2 * qty).toFixed(4)),
    unitPricePerPrint,
    total,
  };
}

export function calculateTieredPrice(
  qty: number,
  tiers: ServiceTier[],
  fallbackBasePrice: number
) {
  const cleanQty = Math.max(1, Number(qty || 1));
  const sorted = [...tiers].sort((a, b) => Number(a.minQty) - Number(b.minQty));
  const matched = sorted.find(
    (t) =>
      cleanQty >= Number(t.minQty) &&
      (t.maxQty === null || t.maxQty === undefined || cleanQty <= Number(t.maxQty))
  );
  const unitPrice = matched ? Number(matched.pricePerUnit) : Number(fallbackBasePrice || 0);
  return {
    tierName: matched ? matched.tierName : 'Standar',
    unitPrice,
    total: Math.round(cleanQty * unitPrice),
  };
}

export function calculateCustomServicePrice(params: {
  qty: number;
  unitPrice: number;
  designFee?: number;
  finishingFee?: number;
  discount?: number;
}) {
  const qty = Math.max(1, Number(params.qty || 1));
  const unitPrice = Math.max(0, Number(params.unitPrice || 0));
  const subtotal = Math.round(qty * unitPrice);
  const total = Math.max(
    0,
    subtotal + Number(params.designFee || 0) + Number(params.finishingFee || 0) - Number(params.discount || 0)
  );
  return { subtotal, total };
}
