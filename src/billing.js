import { validDate, daysBetween, cycleDates, allocateConsumption } from './consumption.js';
import { detectReadingReviews } from './reading-review.js';
export { validDate, daysBetween, cycleDates };
import catalog from './regulatory-data.js';

export { catalog };
export const SOURCES = {
  social: { url:'https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2010/lei/l12212.htm', effective:'2025-07-05', label:'Tarifa Social · Lei 12.212, alterada pela Lei 15.235/2025' },
  discount: { url:'https://www.planalto.gov.br/ccivil_03/leis/2002/l10438compilada.htm', effective:'2026-01-01', label:'Desconto Social · Lei 10.438, com alterações de 2025' },
  tariffs: { url:'https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica', label:'ANEEL · tarifas homologadas das distribuidoras', resource:'fcf2906c-7c32-4b9b-a637-054e7a5234f4' },
  flags: { url:'https://www.gov.br/aneel/pt-br/assuntos/tarifas/bandeiras-tarifarias', effective:'2024-04-01', checkedAt:'2026-10-27', label:'ANEEL · adicionais de bandeira (REH 3.306/2024)', resource:'5879ca80-b3bd-45b1-a135-d9b77c1d5b36' },
  distributor: {url:'https://pi.equatorialenergia.com.br/institucional/tarifa-social-de-baixa-renda/',label:'Equatorial · Tarifa Social e cobranças não isentas',checkedAt:'2026-10-24'},
  allocation: {url:'https://www2.aneel.gov.br/cedoc/ren20211000.pdf',label:'ANEEL · REN 1.000/2021 · faturamento e bandeiras',checkedAt:'2026-10-24'},
  flagRules: { url:'https://www.gov.br/aneel/pt-br/assuntos/tarifas/bandeiras-tarifarias/faq-bandeiras-tarifarias', label:'ANEEL · tributos e Tarifa Social nas bandeiras' },
};
export const BENEFITS = [['none','Sem benefício'],['low-income','Baixa renda / Tarifa Social'],['bpc','BPC — Tarifa Social'],['social-discount','Desconto Social'],['unknown','Não sei — conferir pela fatura']];
export const FLAGS = [['unknown','Não informada'],['green','Verde'],['yellow','Amarela'],['red1','Vermelha 1'],['red2','Vermelha 2']];
export const cycleKey = meter => meter ? `${meter.start}|${meter.end}` : '';
export function defaultAccount() {
  return {source:'manual',provider:'',state:'',tariffBasis:'unknown',benefitAllowance:null,benefitAllowanceCycle:'',benefitAllowanceSource:'',residentialRate:null,socialRate:null,validFrom:'',validTo:'',reference:'',taxIncluded:'unknown',flagIncluded:'unknown',benefit:'unknown',publicLighting:null,taxMode:'unknown',taxAmount:null,taxCycle:'',flagDefault:'unknown',flagMonths:{},otherItems:[],updatedAt:null};
}
export function migrateData(original) {
  const data=structuredClone(original);data.settings||={};
  if(!data.settings.account) {
    const a=defaultAccount(),s=data.settings;
    if(Number.isFinite(s.tariff)&&s.tariff>0)a.residentialRate=s.tariff;
    if(Number.isFinite(s.fixed)&&s.fixed>0)a.otherItems.push({id:'legacy-fixed-v3',name:'Valores fixos do cadastro anterior — conferir',kind:'charge',amount:s.fixed,scope:'recurring',cycle:''});
    a.legacyReview=!!(a.residentialRate||a.otherItems.length);
    s.account=a;
  } else data.settings.account={...defaultAccount(),...data.settings.account};
  // Old fields are archived, never used in the new calculation. Other records stay intact.
  if('tariff' in data.settings||'fixed' in data.settings) {
    data.settings.legacyTariffV2??={tariff:data.settings.tariff??null,fixed:data.settings.fixed??0};
    delete data.settings.tariff;delete data.settings.fixed;
  }
  if((original.version||0)<4){
    data.readingReviews=detectReadingReviews(data);
    for(const appliance of data.appliances||[]){
      appliance.unit??={watts:'W',monthly:'kWh/mês',annual:'kWh/ano',measured:'kWh'}[appliance.mode];
      appliance.periodDays??=30;appliance.daysUsed??=30;appliance.testHours??=null;
      if(appliance.mode==='watts'&&/ar[- ]|condicion/i.test(appliance.name||'')&&appliance.power===5.59){appliance.reviewReason='O valor 5,59 é eficiência em Wh/Wh, não potência elétrica. Os 4 W de standby também não representam a refrigeração.';appliance.legacyPower=appliance.power;appliance.efficiency=5.59;appliance.efficiencyUnit='Wh/Wh';appliance.power=null;}
    }
    // The previous default green was not evidence about an unpublished month.
    data.settings.account.flagDefault='unknown';
    for(const r of data.readings||[])r.unit??='kWh';
    if(data.meter)data.meter.unit??='kWh';
    for(const b of data.bills||[])b.units??={consumption:'kWh',readings:'kWh',amount:'BRL'};
  }
  data.version=4;
  return data;
}
export const cycleMonths=meter=>[...new Set(cycleDates(meter).map(d=>d.slice(0,7)))];
export function officialTariff(provider,kind,date) {
  return catalog.tariffs.find(t=>t.state===provider&&t.kind===kind&&t.start<=date&&t.end>=date)||null;
}
export function flagRate(color,date) {
  if(color==='green')return 0;
  const record=catalog.flagRates.filter(r=>r.color===color&&r.start<=date).sort((a,b)=>b.start.localeCompare(a.start))[0];
  return record?.rate??null;
}
export function validateAccount(a,meter) {
  if(!BENEFITS.some(([b])=>b===a.benefit))return 'Escolha apenas um benefício da lista.';
  if(!['manual','official'].includes(a.source))return 'Escolha a origem da tarifa.';
  if(a.source==='official'&&!catalog.providers.some(p=>p.state===a.provider))return 'Selecione a distribuidora e o estado.';
  for(const key of ['residentialRate','socialRate','publicLighting','taxAmount','benefitAllowance'])if(a[key]!==null&&(!Number.isFinite(a[key])||a[key]<0))return 'Confira os valores: tarifa com ponto ou vírgula decimal; reais com vírgula e até dois centavos.';
  if((a.validFrom&&!validDate(a.validFrom))||(a.validTo&&!validDate(a.validTo))||(a.validFrom&&a.validTo&&a.validFrom>a.validTo))return 'Confira o início e o fim da vigência tarifária.';
  if(a.taxMode==='amount'&&(a.taxAmount===null||!cycleKey(meter)))return 'Informe os tributos e configure o ciclo no medidor.';
  for(const item of a.otherItems) {
    if(!item.name.trim()||!['charge','discount'].includes(item.kind)||!Number.isFinite(item.amount)||item.amount<0||!['once','recurring'].includes(item.scope))return 'Confira nome, tipo e valor de cada cobrança ou desconto.';
    if(item.scope==='recurring'&&(!validDate(item.validFrom)||(item.validTo&&(!validDate(item.validTo)||item.validTo<item.validFrom))))return 'Informe a vigência inicial e confira a final dos itens recorrentes.';
    if(item.scope==='once'&&!item.cycle)return 'Configure o ciclo no medidor antes de adicionar um item somente deste ciclo.';
  }
  return null;
}

// Forecast, not a fiscal invoice. Meter interval is [start,end); benefits are applied
// once per cycle, not once per calendar month. Intermediate readings constrain
// allocation; gaps spanning months are prorated by civil days. No tax rate is assumed.
// Lei 12.212 specifies kWh/month. Cycle-specific proration was not confirmed in
// accessible official text on 2026-10-24; non-30-day cycles require a bill-confirmed quota.
export function priceConsumption(kwh,account,meter,{through,readings=[]}={}) {
  const a={...defaultAccount(),...account};
  const warnings=[],missing=[],sources=[];
  const warn=s=>{if(!warnings.includes(s))warnings.push(s);};
  const need=s=>{if(!missing.includes(s))missing.push(s);};
  const allocation=allocateConsumption(kwh,meter,readings,through);
  const dates=allocation.days.map(d=>d.date),parts={energy:null,taxes:null,flag:null,lighting:a.publicLighting,charges:0,discounts:0};
  if(!Number.isFinite(kwh)||kwh<0)return {parts,warnings,missing:['Dados insuficientes: informe as leituras e as datas do ciclo.'],complete:false,total:null,subtotal:null,sources};
  if(!dates.length)need('Configure as datas do ciclo no medidor.');
  const social=['low-income','bpc'].includes(a.benefit),discount=a.benefit==='social-discount',benefit=social||discount;
  if(!BENEFITS.some(([id])=>id===a.benefit))need('Benefício inválido: confira a configuração.');
  if(a.benefit==='unknown')need('Confira o benefício aplicado na fatura.');
  if(a.source==='manual'&&!/^[A-Z]{2}$/.test(a.state))need('Informe o estado da unidade para conferir a tarifa.');
  if(a.legacyReview)need('Confira a tarifa e os valores fixos trazidos do cadastro anterior.');
  if(benefit&&dates.some(d=>d<(social?SOURCES.social.effective:SOURCES.discount.effective)))need('Este ciclo antecede a vigência da regra de benefício disponível.');
  const includesTax=a.source==='official'?'no':a.taxIncluded;
  const includesFlag=a.source==='official'?'no':a.flagIncluded;
  if(benefit&&(includesTax!=='no'||includesFlag!=='no'))need('Para aplicar o benefício, informe tarifas sem tributos e sem bandeira, ou selecione a tabela ANEEL.');
  let energy=0,validEnergy=dates.length>0;
  if(benefit&&(includesTax!=='no'||includesFlag!=='no'||dates.some(d=>d<(social?SOURCES.social.effective:SOURCES.discount.effective))))validEnergy=false;
  const cycleDays=meter?daysBetween(meter.start,meter.end):0;
  const confirmedAllowance=Number.isFinite(a.benefitAllowance)&&a.benefitAllowance>=0&&a.benefitAllowanceCycle===cycleKey(meter)&&a.benefitAllowanceSource?.trim();
  const allowance=confirmedAllowance?a.benefitAllowance:social?80:120;
  if(benefit&&cycleDays!==30&&!confirmedAllowance)need(`Confirme na fatura a franquia do benefício para o ciclo de ${cycleDays} dias. A proporcionalidade não é presumida.`);
  if(benefit&&a.source==='manual'&&a.tariffBasis!=='normal'){validEnergy=false;need('Confirme que a tarifa residencial informada não foi reduzida pelo benefício; não aplicamos desconto duas vezes.');}
  const charged=social?Math.max(kwh-allowance,0):kwh;
  const share=date=>kwh>0?(allocation.days.find(d=>d.date===date)?.kwh||0)/kwh:1/dates.length;
  for(const date of dates) {
    let normal,subclass;
    if(a.source==='official') {
      const r=officialTariff(a.provider,'residential',date),s=discount?officialTariff(a.provider,'social',date):null;
      normal=r?.rate;subclass=s?.rate;
      for(const record of [r,s])if(record&&!sources.some(x=>x.rowId===record.rowId))sources.push(record);
      if(!r||discount&&!s)need('A tabela ANEEL não cobre toda a vigência deste ciclo nesta distribuidora. Confira as tarifas na fatura.');
    }else {
      normal=a.residentialRate;subclass=a.socialRate;
      if(!a.validFrom||!a.validTo||date<a.validFrom||date>a.validTo) {normal=null;subclass=null;need('Informe tarifas com vigência que cubra todo o ciclo.');}
      if(!a.provider||!a.reference){need('Identifique a distribuidora e a fonte da tarifa informada.');if(discount)subclass=null;}
    }
    if(!Number.isFinite(normal)||normal<0||discount&&(!Number.isFinite(subclass)||subclass<0)) {validEnergy=false;need(discount?'Confira as duas tarifas: residencial e subclasse Desconto Social.':'Informe a tarifa residencial por kWh.');continue;}
    energy+=(discount?Math.min(kwh,allowance)*subclass+Math.max(kwh-allowance,0)*normal:charged*normal)*share(date);
  }
  parts.energy=validEnergy?energy:null;
  if(sources.length>(discount?2:1))warn('Tarifas mudam no ciclo: consumo distribuído entre as leituras disponíveis, por aproximação.');
  if(includesTax==='yes')parts.taxes=0;
  else if(includesTax==='unknown')need('Confira se a tarifa informada inclui tributos.');
  else if(a.taxMode==='exempt')parts.taxes=0;
  else if(a.taxMode==='amount'&&a.taxCycle===cycleKey(meter)&&Number.isFinite(a.taxAmount)) {parts.taxes=a.taxAmount;warn('Tributos: valor informado para este ciclo; o valor final depende da base tributável da fatura.');}
  else need('Informe os tributos deste ciclo ou confirme a isenção pela fatura.');
  if(includesFlag==='yes')parts.flag=0;
  else if(includesFlag==='unknown')need('Confira se a bandeira já está incluída na tarifa.');
  else if(dates.length) {
    let flag=0,validFlag=true;const colors=new Set();
    for(const date of dates) {
      const month=date.slice(0,7),official=catalog.flagMonths[month],color=a.flagMonths[month]||official||a.flagDefault||'unknown';
      colors.add(color);const rate=flagRate(color,date);
      if(rate===null){validFlag=false;need('Bandeira não informada ou sem adicional disponível: confira os meses do ciclo.');}
      else flag+=charged*rate*share(date);
      if(!official&&color!=='unknown')warn('Bandeira de mês ainda não publicado: usada a cor escolhida como hipótese.');
      else if(color!==official)warn('Há uma cor escolhida diferente do histórico ANEEL; confira a fatura.');
    }
    parts.flag=validFlag?flag:null;
    if(allocation.months.length>1&&allocation.approximate)warn('Sem leitura na mudança de mês: distribuição proporcional aos dias entre leituras, por aproximação.');
    else if(allocation.months.length>1)warn('Consumo separado por mês usando as leituras intermediárias disponíveis.');
    if(social&&colors.size>1)warn('A franquia do benefício foi distribuída proporcionalmente ao consumo de cada mês, por aproximação.');
    if(dates.some(d=>d>SOURCES.flags.checkedAt))warn(`Adicionais de bandeira verificados em ${SOURCES.flags.checkedAt}; podem mudar após essa data.`);
  }
  if(includesTax==='yes'&&parts.flag>0){need('A tarifa inclui tributos, mas a bandeira adicionada pode ter tributos próprios. Confira a fatura.');}
  if(parts.lighting===null||!Number.isFinite(parts.lighting)){parts.lighting=null;need('Informe a iluminação pública, inclusive zero se constar isenção.');}
  const activeItems=a.otherItems.filter(i=>i.scope==='recurring'&&(!i.validFrom||i.validFrom<meter?.end)&&(!i.validTo||i.validTo>=meter?.start)||i.scope==='once'&&i.cycle===cycleKey(meter));
  if(activeItems.some(i=>i.scope==='recurring'&&!i.validFrom))need('Confira a vigência dos itens recorrentes do cadastro anterior.');
  for(const i of activeItems)if(Number.isFinite(i.amount)&&i.amount>=0&&['charge','discount'].includes(i.kind))parts[i.kind==='charge'?'charges':'discounts']+=i.amount;
  const rawParts={...parts};
  const cents=value=>Math.round((value+Number.EPSILON)*100)/100;
  for(const key of Object.keys(parts))if(Number.isFinite(parts[key]))parts[key]=cents(parts[key]);
  const subtotal=parts.energy===null?null:cents(parts.energy+(parts.taxes??0)+(parts.flag??0)+(parts.lighting??0)+parts.charges-parts.discounts);
  const complete=!missing.length&&Object.values(parts).every(Number.isFinite);
  return {parts,rawParts,includesTax,includesFlag,activeItems,warnings,missing,complete,total:complete?subtotal:null,subtotal,sources,months:allocation.months,allowance:benefit?allowance:null,benefit:a.benefit};
}

// OCR only proposes explicitly labelled charges/rates; never imports previous
// "benefício bruto/líquido" as a recurring monetary discount.
export function parseAccountText(text) {
  const normalized=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const result={};
  // Keep the fiscal basis attached to the same labelled line. If both gross
  // and net rates are printed, prefer the explicitly net residential rate.
  const candidates=normalized.split(/\r?\n/).flatMap(line=>{
    const match=line.match(/tarifa\s+(?:residencial|de\s+energia)([^\d\n]{0,100})(\d+[,.]\d+)([^\d\n]*)/i);
    if(!match)return [];
    const label=match[1]+' '+match[3];
    const taxIncluded=/sem\s+(?:tributos|impostos)/i.test(label)?'no':/com\s+(?:tributos|impostos)/i.test(label)?'yes':'unknown';
    const tariffBasis=/(?:ja\s+)?(?:reduzida|com\s+beneficio)/i.test(label)?'reduced':/sem\s+beneficio|normal/i.test(label)?'normal':null;
    return [{rate:Number(match[2].replace(',','.')),taxIncluded,tariffBasis}];
  });
  const rate=candidates.find(r=>r.taxIncluded==='no')||candidates[0];
  if(rate){result.residentialRate=rate.rate;result.taxIncluded=rate.taxIncluded;result.tariffBasis=rate.tariffBasis||'unknown';}
  const lighting=normalized.match(/(?:iluminacao\s+publica|\bCIP\b|\bCOSIP\b)[^\d\n]{0,25}(\d[\d.]*,\d{2})/i);
  if(lighting)result.publicLighting=Number(lighting[1].replaceAll('.','').replace(',','.'));
  return result;
}
