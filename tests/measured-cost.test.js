import test from 'node:test';
import assert from 'node:assert/strict';
import {blankData, forecast, highBillAlert} from '../src/domain.js';
import {cycleKey} from '../src/billing.js';

const sample=(account={})=>{
 const d=blankData();
 d.meter={baseline:1000,start:'2026-10-01',end:'2026-10-31'};
 d.readings=[{id:'r',date:'2026-10-11',value:1100}];
 d.settings.account={...d.settings.account,source:'manual',state:'PA',provider:'Teste',reference:'Tarifa fictícia',residentialRate:1.25,validFrom:'2026-01-01',validTo:'2026-12-31',tariffBasis:'normal',benefit:'none',taxIncluded:'yes',flagIncluded:'yes',publicLighting:20,...account};
 return d;
};

test('valor até a leitura usa somente 100 kWh, previsão usa 300 e custos fixos entram uma vez',()=>{
 const d=sample(),before=structuredClone(d),f=forecast(d);
 assert.equal(f.toDateEstimate.amount,145);assert.equal(f.estimate.amount,395);
 assert.equal(f.toDatePricing.parts.energy,125);assert.equal(f.toDatePricing.parts.lighting,20);
 assert.equal(f.toDateEstimate.status,'complete');assert.deepEqual(d,before);
});

test('tributos e iluminação pendentes exibem subtotal parcial sem virar isenção ou alerta',()=>{
 const d=sample({taxIncluded:'no',taxMode:'unknown',publicLighting:null}),f=forecast(d);
 assert.equal(f.toDate,null);assert.equal(f.amount,null);
 assert.deepEqual(f.toDateEstimate,{amount:125,status:'partial',label:'Estimativa parcial'});
 assert.equal(f.estimate.amount,375);assert.equal(f.toDatePricing.parts.taxes,null);
 assert.equal(f.toDatePricing.parts.lighting,null);assert.ok(f.toDatePricing.missing.length>=2);
 assert.equal(highBillAlert(d),null);
});

test('falta de tarifa ou leitura não inventa R$ 0,00 nem usa total da fatura como tarifa',()=>{
 for(const account of [{residentialRate:null},{validTo:'2026-09-30'}]){
  const d=sample(account);d.bills=[{month:'2026-09',amount:500,kwh:300}];
  assert.equal(forecast(d).toDateEstimate.amount,null);
  assert.equal(forecast(d).toDateEstimate.status,'unavailable');
 }
 const d=sample();d.readings=[];assert.equal(forecast(d).toDateEstimate.amount,null);
 assert.equal(forecast(blankData()).toDateEstimate.amount,null);
});

test('edição e exclusão de leituras recalculam o valor atual sem alterar faturas',()=>{
 const d=sample();d.bills=[{id:'b',month:'2026-09',amount:90,kwh:100}];
 d.readings.push({id:'r2',date:'2026-10-21',value:1150});
 assert.equal(forecast(d).toDateEstimate.amount,207.5);
 d.readings[1].value=1160;assert.equal(forecast(d).toDateEstimate.amount,220);
 d.readings.pop();assert.equal(forecast(d).toDateEstimate.amount,145);
 assert.equal(d.bills[0].amount,90);
});

test('Tarifa Social usa consumo já medido para a franquia e não repete benefício',()=>{
 for(const benefit of ['low-income','bpc']){
  const d=sample({benefit,taxIncluded:'no',taxMode:'exempt',flagIncluded:'no',flagMonths:{'2026-10':'green'}});
  const f=forecast(d);assert.equal(f.toDateEstimate.amount,45);assert.equal(f.estimate.amount,295);
  d.readings[0].value=1070;assert.equal(forecast(d).toDateEstimate.amount,20);
 }
});

test('zero calculado e crédito são valores válidos, diferentes de dado ausente',()=>{
 const d=sample({publicLighting:0});d.readings[0].value=1000;
 assert.equal(forecast(d).toDateEstimate.amount,0);assert.equal(forecast(d).toDateEstimate.status,'complete');
 d.settings.account.otherItems=[{name:'Crédito fictício',amount:10,kind:'discount',scope:'once',cycle:cycleKey(d.meter)}];
 assert.equal(forecast(d).toDateEstimate.amount,-10);
});

test('bandeira futura ausente não oculta valor já medido em mês com bandeira conhecida',()=>{
 const d=sample({taxIncluded:'no',taxMode:'exempt',flagIncluded:'no',flagMonths:{'2026-10':'yellow','2026-11':'unknown'}});
 d.meter={baseline:1000,start:'2026-10-20',end:'2026-11-20'};d.readings=[{id:'r',date:'2026-10-30',value:1100}];
 const f=forecast(d);assert.equal(f.toDateEstimate.status,'complete');assert.equal(f.toDateEstimate.amount,146.89);
 assert.equal(f.estimate.status,'partial');assert.equal(f.pricing.parts.flag,null);
});

test('tarifa com bandeira e impostos não duplica esses itens no valor até a leitura',()=>{
 const d=sample({taxAmount:50,taxMode:'amount',flagMonths:{'2026-10':'red2'}});
 d.settings.account.taxCycle=cycleKey(d.meter);
 const f=forecast(d);assert.equal(f.toDatePricing.parts.flag,0);assert.equal(f.toDatePricing.parts.taxes,0);
 assert.equal(f.toDateEstimate.amount,145);
});
