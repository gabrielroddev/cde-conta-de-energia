// A partial amount is the known subtotal, never a replacement for missing
// taxes, flags or other charges. Keep the complete total separate for alerts.
export function monetaryEstimate(pricing) {
  if (pricing.complete && Number.isFinite(pricing.total)) return { amount: pricing.total, status: 'complete', label: 'Valor aproximado' };
  if (Number.isFinite(pricing.subtotal)) return { amount: pricing.subtotal, status: 'partial', label: 'Estimativa parcial' };
  return { amount: null, status: 'unavailable', label: 'Informe a tarifa para estimar' };
}
