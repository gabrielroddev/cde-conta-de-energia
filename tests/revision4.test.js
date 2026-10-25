import test from 'node:test';
import assert from 'node:assert/strict';
import {parseReading,parseDecimal,readingInput,numberInput,formatNumber} from '../src/numbers.js';
import {blankData,forecast,validateReading,validateBill} from '../src/domain.js';
import {daysBetween,allocateConsumption} from '../src/consumption.js';
import {applianceEstimate,applianceComparison,validateAppliance} from '../src/appliances.js';
import {migrateData,defaultAccount,priceConsumption,flagRate,cycleKey} from '../src/billing.js';
import {pendingReadingReviews,resolveReadingReviews} from '../src/reading-review.js';
const near=(a,b)=>{assert.ok(Number.isFinite(a));assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);};
const example=()=>({...blankData(),meter:{baseline:8227,start:'2026-09-25',end:'2026-10-27'},readings:[{id:'now',value:8539,date:'2026-10-24',unit:'kWh'}]});
const appliance=(overrides={})=>({name:'Aparelho',mode:'watts',power:1000,hours:2,daysUsed:20,periodDays:32,quantity:2,active:true,testHours:null,...overrides});
const cycle={start:'2026-09-01',end:'2026-10-01',baseline:1000};
const account=(overrides={})=>({...defaultAccount(),state:'PA',provider:'Teste',reference:'Fatura de teste',residentialRate:1,validFrom:'2026-01-01',validTo:'2026-12-31',tariffBasis:'normal',benefit:'none',taxIncluded:'yes',flagIncluded:'yes',publicLighting:0,...overrides});

test('caso do usuário: 312 kWh medidos, 29 dias, 32 no ciclo e 344,28 previstos',()=>{
 const f=forecast(example());assert.equal(f.used,312);assert.equal(f.elapsed,29);assert.equal(f.cycleDays,32);assert.equal(f.remaining,3);near(f.daily,312/29);near(f.remainingKwh,32.27586206896552);near(f.kwh,344.2758620689655);assert.equal(f.lastDate,'2026-10-24');assert.equal(formatNumber(f.kwh,2),'344,28');assert.equal(f.amount,null);
});
test('leituras brasileiras distinguem milhar de fração e respeitam números já armazenados',()=>{
 for(const [input,value] of [['8.539',8539],['8539',8539],['8.539,125',8539.125],['8,539',8.539],[8.539,8.539],[8539,8539]])assert.equal(parseReading(input),value);
 assert.equal(readingInput(8539),'8.539');assert.equal(parseReading(readingInput(8539.125)),8539.125);
 for(const invalid of ['8.53','8.539.12','8,53,9','','-1','NaN',null])assert.ok(Number.isNaN(parseReading(invalid)));
});
test('aparelhos e tarifas aceitam ponto ou vírgula decimal sem milhares',()=>{
 assert.equal(parseDecimal('1,157477'),1.157477);assert.equal(parseDecimal('1.157477'),1.157477);assert.equal(parseDecimal(1.157477),1.157477);assert.equal(numberInput(1.157477),'1,157477');assert.equal(parseDecimal('5,59'),5.59);assert.equal(parseDecimal('5.59'),5.59);assert.ok(Number.isNaN(parseDecimal('1.234,56')));
});
test('datas civis são invariantes a fuso e rejeitam datas inexistentes',()=>{
 for(const tz of ['UTC','America/Sao_Paulo','Pacific/Auckland']){const previous=process.env.TZ;process.env.TZ=tz;assert.equal(daysBetween('2026-09-25','2026-10-24'),29);if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}
 assert.ok(Number.isNaN(daysBetween('2026-02-30','2026-03-10')));assert.equal(daysBetween('2024-02-28','2024-03-01'),2);
});
test('ausência, divisão por zero, ciclo invertido e consumo negativo não viram zero',()=>{
 for(const d of [blankData(),{...example(),readings:[]},{...example(),readings:[{date:'2026-09-25',value:8539}]},{...example(),meter:{baseline:8227,start:'2026-10-27',end:'2026-09-25'}},{...example(),readings:[{date:'2026-10-24',value:8000}]}]){assert.equal(forecast(d).kwh,null);assert.equal(forecast(d).used,null);assert.ok(forecast(d).reasons.length);}
 const zero=example();zero.readings[0].value=8227;assert.equal(forecast(zero).kwh,0);
});
test('editar e excluir uma leitura recalcula pela leitura restante sem alterar a fatura',()=>{
 const d=example();d.readings.unshift({id:'earlier',date:'2026-10-10',value:8387});d.bills=[{id:'bill',month:'2026-09',amount:299.39,kwh:298}];
 assert.equal(validateReading(d,8540,'2026-10-24','now'),null);d.readings[1].value=8540;near(forecast(d).kwh,313/29*32);
 d.readings=d.readings.filter(r=>r.id!=='now');near(forecast(d).kwh,160/15*32);assert.equal(d.bills[0].amount,299.39);
});
test('watts usa horas, dias escolhidos e quantidade, sem bloquear potência baixa',()=>{
 near(applianceEstimate(appliance(),32).kwh,80);near(applianceEstimate(appliance({power:4}),32).kwh,.32);
 assert.equal(validateAppliance(appliance({power:5.59})),null);assert.match(validateAppliance(appliance({hours:25})),/24/);assert.match(validateAppliance(appliance({daysUsed:33})),/dias/);
});
test('kWh mensais não multiplicam horas, adaptam outro período na base 30',()=>{
 const a=appliance({mode:'monthly',power:60,hours:24});near(applianceEstimate(a,32).kwh,128);a.hours=0;near(applianceEstimate(a,32).kwh,128);
});
test('etiqueta anual sem base documentada é referência mensal e não previsão por horas',()=>{
 const a=appliance({mode:'annual',power:1200,hours:1});const r=applianceEstimate(a,30);assert.equal(r.reference,true);assert.equal(r.monthlyReference,200);a.hours=24;assert.equal(applianceEstimate(a,30).kwh,200);
});
test('etiqueta anual com horas de ensaio documentadas usa proporção sem inventar watts',()=>{
 const a=appliance({mode:'annual',power:620,testHours:2000,testReference:'Etiqueta do fabricante',hours:8,daysUsed:30,periodDays:30,quantity:1});near(applianceEstimate(a,30).kwh,74.4);assert.equal(applianceEstimate(a,30).reference,false);assert.equal(a.power,620);assert.match(validateAppliance({...a,testReference:''}),/fonte/);
});
test('consumo medido diferencia unidade e conjunto, com datas reais',()=>{
 const a=appliance({mode:'measured',power:20,measuredStart:'2026-10-01',measuredEnd:'2026-10-11',measuredScope:'unit',quantity:3});assert.equal(applianceEstimate(a,32).kwh,192);a.measuredScope='group';assert.equal(applianceEstimate(a,32).kwh,64);a.measuredEnd=a.measuredStart;assert.equal(applianceEstimate(a,32).kwh,null);
});
test('5,59 W antigo é preservado como eficiência e retirado da estimativa',()=>{
 const d={...example(),version:3,appliances:[appliance({name:'Ar-condicionado',power:5.59})]};const migrated=migrateData(d);const a=migrated.appliances[0];assert.equal(d.appliances[0].power,5.59);assert.equal(a.legacyPower,5.59);assert.equal(a.power,null);assert.equal(a.efficiencyUnit,'Wh/Wh');assert.equal(applianceEstimate(a,32).kwh,null);assert.equal(applianceComparison(migrated.appliances,32).kwh,null);assert.equal(applianceComparison(migrated.appliances,32).pending,1);near(forecast(migrated).kwh,344.2758620689655);
});
test('total de aparelhos com pendências é parcial e não atribui a diferença a um aparelho',()=>{
 const list=[appliance(),appliance({reviewReason:'Revisar',power:null})];const c=applianceComparison(list,32);assert.equal(c.kwh,80);assert.equal(c.pending,1);const d={...example(),appliances:list};near(forecast(d).kwh,344.2758620689655);
});
test('migração não multiplica leituras ambíguas; só a confirmação muda os números',()=>{
 const d={...example(),version:3,meter:{...example().meter,baseline:8.227},readings:[{id:'now',date:'2026-10-24',value:8.539}]};const m=migrateData(d);assert.equal(m.meter.baseline,8.227);assert.equal(m.readings[0].value,8.539);assert.equal(pendingReadingReviews(m).length,2);assert.equal(forecast(m).kwh,null);
 const choices=Object.fromEntries(pendingReadingReviews(m).map(r=>[r.key,'thousands']));const corrected=resolveReadingReviews(m,choices);assert.equal(corrected.meter.baseline,8227);assert.equal(corrected.readings[0].value,8539);near(forecast(corrected).kwh,344.2758620689655);assert.equal(m.readings[0].value,8.539);assert.deepEqual(migrateData(corrected),corrected);
});
test('usuário pode manter leituras fracionárias antigas; não há mudança automática',()=>{
 const d=migrateData({...example(),version:3,meter:{...example().meter,baseline:8.227},readings:[{id:'now',date:'2026-10-24',value:8.539}]});const choices=Object.fromEntries(pendingReadingReviews(d).map(r=>[r.key,'keep']));const kept=resolveReadingReviews(d,choices);assert.equal(kept.readings[0].value,8.539);assert.equal(pendingReadingReviews(kept).length,0);assert.throws(()=>resolveReadingReviews(d,{}),/escolha/);
});
test('bandeira por mês usa leitura de fronteira, mantendo a soma exata do consumo',()=>{
 const meter={start:'2026-09-20',end:'2026-10-20',baseline:1000},readings=[{date:'2026-10-01',value:1050},{date:'2026-10-20',value:1300}];const allocation=allocateConsumption(300,meter,readings);near(allocation.months[0].kwh,50);near(allocation.months[1].kwh,250);assert.equal(allocation.months.reduce((s,m)=>s+m.kwh,0),300);assert.equal(allocation.approximate,false);
 const p=priceConsumption(300,account({taxIncluded:'no',taxMode:'exempt',flagIncluded:'no',flagMonths:{'2026-09':'yellow','2026-10':'green'}}),meter,{readings});assert.equal(p.parts.flag,.94);assert.equal(p.total,300.94);
});
test('sem leitura na virada do mês, usa intervalos medidos e proporcionalidade identificada',()=>{
 const meter={start:'2026-09-20',end:'2026-10-20',baseline:1000},readings=[{date:'2026-09-25',value:1010},{date:'2026-10-10',value:1160},{date:'2026-10-20',value:1300}];const r=allocateConsumption(300,meter,readings);near(r.months[0].kwh,70);near(r.months[1].kwh,230);assert.equal(r.approximate,true);assert.equal(r.months.reduce((s,m)=>s+m.kwh,0),300);
});
test('bandeira ausente não vira verde e conversão por 100 kWh ocorre uma só vez',()=>{
 const meter={start:'2026-11-01',end:'2026-12-01'};const p=priceConsumption(100,account({taxIncluded:'no',taxMode:'exempt',flagIncluded:'no'}),meter);assert.equal(p.parts.flag,null);assert.equal(p.total,null);near(flagRate('yellow','2026-10-24'),1.885/100);
 const green=priceConsumption(100,account({taxIncluded:'no',taxMode:'exempt',flagIncluded:'no',flagMonths:{'2026-11':'green'}}),meter);assert.equal(green.parts.flag,0);assert.equal(green.parts.energy,100);
});
test('tarifa já reduzida não recebe o benefício novamente',()=>{
 const p=priceConsumption(200,account({tariffBasis:'reduced',benefit:'bpc',taxIncluded:'no',flagIncluded:'no',taxMode:'exempt'}),cycle);assert.equal(p.parts.energy,null);assert.match(p.missing.join(' '),/duas vezes/);
});
test('franquia não é prorrogada ou proporcionalizada por suposição em ciclo de 32 dias',()=>{
 const meter=example().meter,a=account({benefit:'bpc',taxIncluded:'no',taxMode:'exempt',flagIncluded:'no'});const p=priceConsumption(344.275862,a,meter);assert.equal(p.total,null);assert.match(p.missing.join(' '),/32 dias/);
 const confirmed=priceConsumption(344.275862,{...a,benefitAllowance:80,benefitAllowanceCycle:cycleKey(meter),benefitAllowanceSource:'Fatura confirmada'},meter);assert.equal(confirmed.allowance,80);assert.equal(confirmed.complete,true);
});
test('vigência de itens recorrentes impede cobranças fora do período e preserva histórico',()=>{
 const items=[{name:'Serviço',amount:20,kind:'charge',scope:'recurring',validFrom:'2026-09-01',validTo:'2026-09-30'}];assert.equal(priceConsumption(100,account({otherItems:items}),cycle).total,120);assert.equal(priceConsumption(100,account({otherItems:items}),{start:'2026-10-01',end:'2026-11-01'}).total,100);
 const d=example();d.bills=[{id:'b1',month:'2026-09',amount:299.39,kwh:298}];const before=structuredClone(d.bills);d.settings.account=account({residentialRate:2});forecast(d);assert.deepEqual(d.bills,before);
});
test('referência de R$ 299,39 reconcilia apenas os itens daquela fatura',()=>{
 // 298 kWh = 80 gratuitos + 218 faturados. Fixture histórica: tributos já
 // incluídos, ajustes bruto/líquido e bandeira pontuais, nunca recorrentes.
 const items=[['Bruto',86.22,'charge'],['Líquido',66.82,'discount'],['Bandeira histórica',5.81,'charge']].map(([name,amount,kind])=>({name,amount,kind,scope:'once',cycle:cycleKey(cycle)}));
 const a=account({residentialRate:1.157477,publicLighting:21.85,otherItems:items});const p=priceConsumption(218,a,cycle);assert.equal(p.parts.energy,252.33);assert.equal(p.total,299.39);const next=priceConsumption(218,a,{start:'2026-10-01',end:'2026-11-01'});assert.equal(next.parts.charges,0);assert.equal(next.parts.discounts,0);
});
