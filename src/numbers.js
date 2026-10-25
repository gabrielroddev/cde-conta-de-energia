// Stored numbers are never parsed as localized text a second time.
export const parseReading = value => {
  if(typeof value==='number')return Number.isFinite(value)&&value>=0?value:NaN;
  const s=String(value??'').trim();
  return /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(s)?Number(s.replaceAll('.','').replace(',','.')):NaN;
};
export const parseDecimal = value => {
  if(typeof value==='number')return Number.isFinite(value)&&value>=0?value:NaN;
  const s=String(value??'').trim();
  return /^\d+(?:[.,]\d+)?$/.test(s)?Number(s.replace(',','.')):NaN;
};
export const formatNumber=(value,decimals=15)=>Number.isFinite(value)?value.toLocaleString('pt-BR',{maximumFractionDigits:decimals}):'Dados insuficientes';
export const numberInput=value=>Number.isFinite(value)?value.toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:20}):'';
export const readingInput=value=>Number.isFinite(value)?value.toLocaleString('pt-BR',{maximumFractionDigits:20}):'';
