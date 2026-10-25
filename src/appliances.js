import { daysBetween } from './billing.js';

export const APPLIANCE_MODES=[['watts','Potência elétrica em watts (W)'],['monthly','Consumo em kWh/mês'],['annual','Consumo em kWh/ano'],['measured','Consumo medido em um período']];
export const applianceUnit=mode=>({watts:'W',monthly:'kWh/mês',annual:'kWh/ano',measured:'kWh'}[mode]||'');
export function validateAppliance(a) {
  if(!a.name?.trim())return 'Informe o nome do aparelho.';
  if(!APPLIANCE_MODES.some(([id])=>id===a.mode))return 'Escolha como informar o consumo.';
  if(!Number.isInteger(a.quantity)||a.quantity<1||a.quantity>100)return 'Informe uma quantidade de 1 a 100.';
  if(!Number.isFinite(a.periodDays)||a.periodDays<=0||a.periodDays>366)return 'O período da estimativa deve ter entre 1 e 366 dias.';
  if(a.reviewReason)return null; // Keep a pending record without inventing a replacement.
  if(!Number.isFinite(a.power)||a.power<0)return 'Informe um valor válido. Use ponto ou vírgula decimal, sem milhares.';
  if(a.mode==='watts'||a.mode==='annual'&&a.testHours!==null){
    if(!Number.isFinite(a.hours)||a.hours<0||a.hours>24)return 'As horas de uso por dia devem estar entre 0 e 24.';
    if(!Number.isFinite(a.daysUsed)||a.daysUsed<0||a.daysUsed>a.periodDays)return 'Os dias de uso devem estar entre zero e os dias do período.';
  }
  if(a.mode==='annual'&&a.testHours!==null&&(!Number.isFinite(a.testHours)||a.testHours<=0||!a.testReference?.trim()))return 'Informe as horas anuais do ensaio e a fonte que documenta essa base; ou deixe a base em branco.';
  if(a.mode==='measured'){
    if(!(daysBetween(a.measuredStart,a.measuredEnd)>0))return 'A data final da medição deve ser posterior à inicial.';
    if(!['unit','group'].includes(a.measuredScope))return 'Informe se a medição foi de uma unidade ou de todo o conjunto.';
  }
  return null;
}
export function applianceEstimate(a,periodDays=30){
  const result={kwh:null,periodDays,reference:false,pending:false,monthlyReference:null,reason:'',notes:[]};
  if(!a.active)return {...result,kwh:0,reason:'Fora de uso'};
  if(a.reviewReason)return {...result,pending:true,reason:'Consumo não estimado — revisar cadastro'};
  const normalized={periodDays:30,daysUsed:30,testHours:null,...a};
  if(!Number.isFinite(periodDays)||periodDays<=0||validateAppliance(normalized))return {...result,pending:true,reason:'Consumo não estimado — revisar cadastro'};
  const q=a.quantity;
  switch(a.mode){
    case 'watts':result.kwh=a.power/1000*a.hours*normalized.daysUsed*q*periodDays/normalized.periodDays;result.notes.push('Potência nominal: consumo aproximado. Em aparelhos inverter, a potência varia.');break;
    case 'monthly':result.kwh=a.power*q*periodDays/30;result.notes.push('Proporção da etiqueta com base explícita de 30 dias; horas não são multiplicadas novamente.');break;
    case 'annual':
      result.monthlyReference=a.power/12*q;
      if(normalized.testHours===null){result.reference=true;result.kwh=result.monthlyReference*periodDays/30;result.reason='Referência da etiqueta';result.notes.push('Média mensal de referência = kWh/ano ÷ 12. Não é uma previsão personalizada de uso.');}
      else {result.kwh=a.power/normalized.testHours*a.hours*normalized.daysUsed*q*periodDays/normalized.periodDays;result.notes.push('Proporção pelas horas anuais documentadas do ensaio. Clima, condições e funcionamento podem diferir do uso real.');}
      break;
    case 'measured':result.kwh=a.power/daysBetween(a.measuredStart,a.measuredEnd)*periodDays*(a.measuredScope==='group'?1:q);result.notes.push('Projeção da média medida, supondo uso semelhante. Medição do conjunto não multiplica novamente a quantidade.');break;
  }
  if(!Number.isFinite(result.kwh))return {...result,kwh:null,pending:true,reason:'Consumo não estimado — revisar cadastro'};
  return result;
}
export function applianceComparison(appliances,days=30){
  const active=appliances.filter(a=>a.active),estimates=active.map(a=>applianceEstimate(a,days));
  const known=estimates.filter(r=>r.kwh!==null),pending=estimates.filter(r=>r.pending).length;
  return {kwh:known.length?known.reduce((sum,r)=>sum+r.kwh,0):active.length?null:0,pending,reference:estimates.some(r=>r.reference),count:active.length,days};
}
