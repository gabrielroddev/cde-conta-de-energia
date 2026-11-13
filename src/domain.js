import { defaultAccount, priceConsumption, validDate, daysBetween } from './billing.js';
import { BILL_FLAGS } from './bill-flags.js';
import { monetaryEstimate } from './estimate.js';
import { formatNumber, parseDecimal, parseReading } from './numbers.js';
import { applianceEstimate, applianceComparison } from './appliances.js';
import { pendingReadingReviews } from './reading-review.js';
export { daysBetween };
export { parseReading, numberInput, readingInput } from './numbers.js';
export const number = value => {
  if (typeof value === 'number') return value;
  const s = String(value ?? '').replace(/[^\d,.-]/g, '');
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};
export const ocrNumber = value => number(/^\d{1,3}(\.\d{3})+$/.test(String(value)) ? String(value).replace(/\./g,'') : value);
export const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const money = v => Number.isFinite(v) ? v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}) : '—';
export const decimal = formatNumber;
export const energyNumber = parseDecimal;
export const currencyNumber = value => /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(String(value).trim()) ? number(value) : NaN;
export const currencyInput = value => Number.isFinite(value) ? value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}) : '';
export const dayLabel = s => s ? new Date(s+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','') : '—';
export const monthLabel = s => s ? new Date(s+'-15T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'}) : 'Sem fatura';
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export function blankData() { return { version:4, bills:[],readings:[],appliances:[],meter:null,profile:{name:'',utility:'Equatorial'},settings:{theme:'light',account:defaultAccount()},demo:false }; }
export function demoData() {
  const d = new Date(), y=d.getFullYear(), m=d.getMonth();
  const date = (offset, day) => {const n=new Date(y,m+offset,day,12);return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;};
  const values=[232,256,298,274,285,250];
  const base = blankData();
  return {...base,demo:true,settings:{theme:'light',account:{...defaultAccount(),provider:'Exemplo fictício',state:'PA',tariffBasis:'normal',residentialRate:.87,benefit:'none',taxIncluded:'yes',flagIncluded:'yes',publicLighting:20.92,validFrom:date(-6,1),validTo:date(2,1),reference:'Dados fictícios da demonstração'}},bills:values.map((kwh,i)=>({id:`demo-b${i}`,month:date(i-5,1).slice(0,7),amount:+(kwh*.87+20.92).toFixed(2),kwh,due:date(i-5,28),previousReading:12286-values.slice(i+1).reduce((s,v)=>s+v,0)-kwh,reading:12286-values.slice(i+1).reduce((s,v)=>s+v,0),previousReadingDate:date(i-6,7),readingDate:date(i-5,7),nextReadingDate:date(i-4,7),source:'Exemplo'})),meter:{name:'Medidor residencial',serial:'CDE 10248',baseline:12286,start:date(0,7),end:date(1,7)},readings:d.getDate()>7?[{id:'demo-r1',date:date(0,Math.min(d.getDate(),24)),value:12286+(Math.min(d.getDate(),24)-7)*8.35,source:'Exemplo'}]:[],appliances:[{id:'demo-a1',name:'Ar-condicionado',brand:'Samsung',model:'WindFree',mode:'watts',power:900,hours:5,quantity:1,active:true,icon:'air-vent'},{id:'demo-a2',name:'Geladeira',brand:'Brastemp',model:'Frost Free',mode:'monthly',power:45,hours:24,quantity:1,active:true,icon:'refrigerator'},{id:'demo-a3',name:'Smart TV',brand:'LG',model:'55 polegadas',mode:'watts',power:110,hours:4,quantity:1,active:true,icon:'tv'}]};
}
export const latestBill = data => [...data.bills].sort((a,b)=>b.month.localeCompare(a.month)||String(b.readingDate||'').localeCompare(String(a.readingDate||'')))[0];
export const applianceDaily = a => applianceEstimate({...a,name:a.name||'Aparelho'},30).kwh===null?null:applianceEstimate({...a,name:a.name||'Aparelho'},30).kwh/30;
export function readingPoints(data) {
  const points=[...data.readings];
  for(const b of data.bills) {
    if(Number.isFinite(b.previousReading)&&b.previousReadingDate)points.push({id:`${b.id}-previous`,billId:b.id,date:b.previousReadingDate,value:b.previousReading,source:'Fatura · anterior'});
    if(Number.isFinite(b.reading)&&b.readingDate)points.push({id:`${b.id}-current`,billId:b.id,date:b.readingDate,value:b.reading,source:'Fatura · atual'});
  }
  if(data.meter)points.push({id:'baseline',date:data.meter.start,value:data.meter.baseline,source:'Início do ciclo'});
  return points.filter((r,i)=>points.findIndex(p=>p.date===r.date&&p.value===r.value)===i).sort((a,b)=>b.date.localeCompare(a.date));
}
export function syncBillMeter(data) {
  const b=latestBill(data);
  if(b&&Number.isFinite(b.reading)&&b.readingDate&&b.nextReadingDate)data.meter={unit:'kWh',name:data.meter?.name||'Medidor residencial',serial:data.meter?.serial||'',baseline:b.reading,start:b.readingDate,end:b.nextReadingDate,sourceBillId:b.id};
  else if(data.meter?.sourceBillId)data.meter=null;
}
export function validateBill(data,bill) {
  if(bill.flag!=null&&!BILL_FLAGS.some(([id])=>id===bill.flag))return 'Escolha uma bandeira da lista ou deixe como não informada.';
  if(!Number.isFinite(bill.amount)||bill.amount<0||!Number.isFinite(bill.kwh)||bill.kwh<0)return 'Confira o valor da fatura e o consumo.';
  if(!/^\d{4}-\d{2}$/.test(bill.month)||!bill.due||!validDate(bill.due))return 'Informe o mês e o vencimento da fatura.';
  if(data.bills.some(b=>b.month===bill.month&&b.id!==bill.id))return 'Já existe uma fatura para esse mês. Edite o registro no histórico.';
  const period=daysBetween(bill.previousReadingDate,bill.readingDate),next=daysBetween(bill.readingDate,bill.nextReadingDate);
  if(!Number.isFinite(period)||period<1||period>90||bill.readingDate>isoToday()||!Number.isFinite(next)||next<1||next>90)return 'Confira as datas: anterior < atual < próxima. Os ciclos devem ter de 1 a 90 dias e a leitura atual não pode ser futura.';
  if(!Number.isFinite(bill.previousReading)||bill.previousReading<0||!Number.isFinite(bill.reading)||bill.reading<bill.previousReading)return 'A leitura atual deve ser maior ou igual à anterior.';
  const other={...data,bills:data.bills.filter(b=>b.id!==bill.id),readings:data.readings.filter(r=>r.billId!==bill.id),meter:data.meter?.sourceBillId===bill.id?null:data.meter};
  for(const [date,value] of [[bill.previousReadingDate,bill.previousReading],[bill.readingDate,bill.reading]]) {
    const points=readingPoints(other);
    if(points.some(r=>(r.date===date&&r.value!==value)||(r.date<date&&r.value>value)||(r.date>date&&r.value<value)))return 'As leituras não combinam com os registros salvos. Confira as datas e os números.';
  }
  return null;
}
export function validateReading(data, value, date, excludeId) {
  if (!Number.isFinite(value) || value<0) return 'Informe uma leitura válida, maior ou igual a zero.';
  if (!date || !validDate(date) || date>isoToday()) return 'A leitura deve ter uma data válida, até hoje.';
  const points=readingPoints(data).filter(r=>!excludeId || r.id!==excludeId);
  if (points.some(r=>r.date===date)) return 'Já existe uma leitura nessa data. Edite o registro existente no histórico.';
  if (points.some(r=>r.date<date && r.value>value) || points.some(r=>r.date>date && r.value<value)) return 'A leitura acumulada deve aumentar com o tempo. Confira os números e a data; se houve troca do medidor, confira o novo ciclo antes de calcular.';
  return null;
}
export function forecast(data) {
  const meter=data.meter,cycleDays=meter?daysBetween(meter.start,meter.end):null;
  const readings=meter?data.readings.filter(r=>validDate(r.date)&&r.date>meter.start&&r.date<=meter.end&&r.date<=isoToday()).sort((a,b)=>b.date.localeCompare(a.date)):[];
  const latest=readings[0],elapsed=latest?daysBetween(meter.start,latest.date):null;
  const reasons=[];
  if(!meter||!Number.isFinite(meter.baseline)||meter.baseline<0||!Number.isFinite(cycleDays)||cycleDays<=0)reasons.push('Informe a leitura da última fatura e as datas do ciclo em ordem.');
  if(!latest||!Number.isFinite(latest.value)||latest.value<0||!(elapsed>0))reasons.push('Informe uma leitura atual válida, em data posterior à leitura inicial.');
  if(latest&&latest.value<meter.baseline)reasons.push('Leitura atual inferior à inicial: confira os dados ou a troca do medidor.');
  if(pendingReadingReviews(data).some(r=>r.date>=meter?.start&&r.date<=meter?.end))reasons.push('Confira a interpretação das leituras antigas antes de calcular.');
  const measured=!reasons.length;
  const used=measured?latest.value-meter.baseline:null;
  const remaining=measured?daysBetween(latest.date,meter.end):null;
  const daily=measured?used/elapsed:null,remainingKwh=measured?daily*remaining:null;
  const kwh=measured?used+remainingKwh:null;
  const pricing=priceConsumption(kwh,data.settings.account,meter,{readings});
  const toDatePricing=priceConsumption(used,data.settings.account,meter,{through:latest?.date,readings});
  const comparison=applianceComparison(data.appliances,cycleDays>0?cycleDays:30);
  return {cycleDays,daily,dailyAppliances:comparison.kwh===null?null:comparison.kwh/comparison.days,comparison,measuredDaily:daily,remaining,remainingKwh,elapsed,used,kwh,pricing,toDatePricing,estimate:monetaryEstimate(pricing),toDateEstimate:monetaryEstimate(toDatePricing),amount:pricing.complete?pricing.total:null,toDate:toDatePricing.complete?toDatePricing.total:null,source:measured?'Média das leituras do medidor':'Dados insuficientes',reasons,measured,lastDate:latest?.date,stale:!!meter&&isoToday()>meter.end};
}
export function highBillAlert(data) {
  const b=latestBill(data),f=forecast(data);
  if(data.demo||!b||!data.meter||f.stale||!f.measured||!f.pricing.complete||f.amount===null||f.amount<=b.amount)return null;
  return {key:`${b.id}:${b.amount}:${data.meter.start}:${data.meter.end}`,amount:f.amount,limit:b.amount};
}
export function parseBillText(text) {
  const normalized=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const lines=normalized.split(/\n/).map(s=>s.trim()).filter(Boolean);
  const result={};
  const amount=normalized.match(/(?:total\s+a\s+pagar|valor\s+(?:total|a\s+pagar|da\s+fatura))[^\d\n]{0,30}(?:\n\s*)?(?:R\$\s*)?(\d[\d.]*,\d{2})/i);
  if(amount)result.amount=number(amount[1]);
  const consumption=normalized.match(/(?:consumo\s*(?:faturado|do\s+mes|mensal)?\s*(?:\(?kwh\)?)?\s*[:\-]?\s*)(\d[\d.,]*)/i) || normalized.match(/(\d[\d.,]*)\s*kwh\b/i);
  if(consumption)result.kwh=ocrNumber(consumption[1]);
  const due=normalized.match(/vencimento[^\d]{0,25}(\d{2})\/(\d{2})\/(\d{4})/i);
  if(due)result.due=`${due[3]}-${due[2]}-${due[1]}`;
  const read=normalized.match(/leitura\s+atual[^\d]{0,25}(\d[\d.,]*)/i);
  if(read)result.reading=ocrNumber(read[1]);
  const previous=normalized.match(/leitura\s+anterior[^\d]{0,25}(\d[\d.,]*)/i);
  if(previous)result.previousReading=ocrNumber(previous[1]);
  for(const [name,label] of [['previousReadingDate','anterior'],['readingDate','atual'],['nextReadingDate','proxima']]) {
    const match=normalized.match(new RegExp(`(?:data\\s+(?:da\\s+)?(?:leitura\\s+)?${label}|${label}\\s+leitura)[^\\d]{0,20}(\\d{2})/(\\d{2})/(\\d{4})`,'i'));
    if(match)result[name]=`${match[3]}-${match[2]}-${match[1]}`;
  }
  const reference=normalized.match(/(?:referencia|competencia|mes\s*\/\s*ano)[^\d]{0,20}(\d{2})\/(\d{4})/i);
  if(reference)result.month=`${reference[2]}-${reference[1]}`;
  return result;
}
