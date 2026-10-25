import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultAccount,migrateData,priceConsumption,cycleKey,cycleMonths,officialTariff,flagRate,parseAccountText,validateAccount} from '../src/billing.js';
const meter={start:'2026-09-01',end:'2026-10-01'};
const account=(overrides={})=>({...defaultAccount(),provider:'Distribuidora de teste',state:'PA',tariffBasis:'normal',residentialRate:1,socialRate:.8,validFrom:'2026-01-01',validTo:'2026-12-31',reference:'Fatura de teste',benefit:'none',taxIncluded:'no',flagIncluded:'no',publicLighting:20,taxMode:'amount',taxAmount:10,taxCycle:cycleKey(meter),flagMonths:{'2026-09':'green'},...overrides});
const price=(kwh,overrides={})=>priceConsumption(kwh,account(overrides),meter);
const near=(a,b)=>{assert.ok(Number.isFinite(a));assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);};

test('Tarifa Social e BPC: mesmos primeiros 80 kWh gratuitos, sem faixas antigas',()=>{
 for(const benefit of ['low-income','bpc'])for(const [kwh,energy] of [[0,0],[79.999,0],[80,0],[80.5,.5],[120,40],[250,170]]){
  const p=price(kwh,{benefit});near(p.parts.energy,energy);near(p.total,energy+30);assert.equal(p.complete,true);
 }
});
test('Desconto Social aplica subclasse a 120 e normal ao excedente, sem os 80 gratuitos',()=>{
 for(const [kwh,energy] of [[0,0],[80,64],[120,96],[120.5,96.5],[250,226]])near(price(kwh,{benefit:'social-discount'}).parts.energy,energy);
});
test('benefício não é lista acumulável e unknown deixa cálculo parcial',()=>{
 assert.match(validateAccount(account({benefit:['bpc','social-discount']}),meter),/apenas um/);
 assert.equal(price(100,{benefit:'unknown'}).complete,false);
});
test('tarifa com tributos ou bandeira não pode ser usada como tarifa líquida de benefício',()=>{
 for(const benefit of ['bpc','low-income','social-discount'])for(const props of [{taxIncluded:'yes'},{taxIncluded:'unknown'},{flagIncluded:'yes'},{flagIncluded:'unknown'}]){
  const p=price(200,{benefit,...props});assert.equal(p.parts.energy,null);assert.equal(p.total,null);
 }
});
test('tarifa que já inclui tributos e bandeira não duplica cobranças',()=>{
 const p=price(100,{taxIncluded:'yes',flagIncluded:'yes',taxAmount:999,flagMonths:{'2026-09':'red2'}});
 near(p.total,120);assert.equal(p.parts.taxes,0);assert.equal(p.rawParts.flag,0);
});
test('tributos não informados e iluminação ausente não viram isenção',()=>{
 const p=price(80,{benefit:'bpc',taxMode:'unknown',publicLighting:null});assert.equal(p.parts.energy,0);assert.equal(p.parts.taxes,null);assert.equal(p.parts.lighting,null);assert.equal(p.total,null);
});
test('tributos em reais não se repetem no ciclo seguinte',()=>{
 assert.equal(priceConsumption(200,account(),{start:'2026-10-01',end:'2026-11-01'}).parts.taxes,null);
});
test('bandeira da Tarifa Social cobra somente excedente e tem tributos próprios',()=>{
 near(price(180,{benefit:'bpc',flagMonths:{'2026-09':'yellow'}}).rawParts.flag,1.885);
 near(price(180,{benefit:'social-discount',flagMonths:{'2026-09':'yellow'}}).rawParts.flag,3.393);
 assert.equal(price(180,{taxIncluded:'yes',flagMonths:{'2026-09':'yellow'}}).complete,false);
});
test('bandeiras ponderadas por dias, sem reiniciar 80 kWh na mudança de mês',()=>{
 const m={start:'2026-09-16',end:'2026-10-16'},a=account({benefit:'bpc',taxCycle:cycleKey(m),flagMonths:{'2026-09':'yellow','2026-10':'green'}});
 const p=priceConsumption(180,a,m);near(p.parts.energy,100);near(p.rawParts.flag,.9425);assert.match(p.warnings.join(' '),/proporcional/);
 assert.deepEqual(cycleMonths({start:'2026-12-15',end:'2027-01-15'}),['2026-12','2027-01']);
 assert.deepEqual(cycleMonths({start:'2024-02-29',end:'2024-03-01'}),['2024-02']);
});
test('adicionais oficiais por vigência e mês futuro identificado como hipótese',()=>{
 assert.equal(flagRate('yellow','2026-10-24'),.01885);assert.equal(flagRate('red1','2026-10-24'),.04463);assert.equal(flagRate('red2','2026-10-24'),.07877);
 const m={start:'2026-11-01',end:'2026-12-01'},p=priceConsumption(100,account({taxCycle:cycleKey(m),flagDefault:'red2'}),m);near(p.rawParts.flag,7.877);assert.match(p.warnings.join(' '),/hipótese/);
});
test('catálogo por distribuidora e vigência, sem prolongar tarifa vencida em GO',()=>{
 near(officialTariff('PA','residential','2026-10-24').rate,1.04322);
 near(officialTariff('PA','social','2026-10-24').rate,.94732);
 assert.equal(officialTariff('GO','residential','2026-10-24'),null);
 const p=price(200,{source:'official',provider:'GO'});assert.equal(p.complete,true);
 assert.equal(priceConsumption(200,account({source:'official',provider:'GO'}),{start:'2026-10-01',end:'2026-11-01'}).parts.energy,null);
});
test('mudança de tarifa dentro do ciclo usa vigências reais e identifica aproximação',()=>{
 const m={start:'2026-09-01',end:'2026-10-01'},p=priceConsumption(200,account({source:'official',provider:'PA',benefit:'social-discount'}),m);
 near(p.rawParts.energy,(17*(120*.889+80*.9783)+13*(120*.94732+80*1.04322))/30);
 assert.equal(p.sources.length,4);assert.match(p.warnings.join(' '),/Tarifas mudam/);
});
test('Desconto Social não inventa tarifa ausente nem usa tarifa manual sem fonte',()=>{
 for(const patch of [{socialRate:null},{reference:''},{provider:''},{validTo:'2026-09-10'}])assert.equal(price(150,{benefit:'social-discount',...patch}).parts.energy,null);
});
test('cobranças e descontos distinguem ciclo atual e recorrência',()=>{
 const items=[{id:'1',name:'Serviço',kind:'charge',amount:12,scope:'recurring',validFrom:'2026-01-01',validTo:''}, {id:'2',name:'Crédito',kind:'discount',amount:5,scope:'once',cycle:cycleKey(meter)}, {id:'3',name:'Passado',kind:'charge',amount:900,scope:'once',cycle:'2026-08-01|2026-09-01'}];
 const p=price(100,{otherItems:items});near(p.total,137);assert.equal(p.activeItems.length,2);
 const next=priceConsumption(100,account({otherItems:items}),{start:'2026-10-01',end:'2026-11-01'});assert.equal(next.parts.discounts,0);assert.equal(next.parts.charges,12);
});
test('crédito excedente é preservado sem esconder valores da composição',()=>near(price(0,{otherItems:[{name:'Crédito',kind:'discount',amount:40,scope:'recurring',validFrom:'2026-01-01',validTo:''}]}).total,-10));
test('migração preserva todos os dados, arquiva campos antigos e não duplica itens',()=>{
 const original={version:2,bills:[{id:'b',amount:1234.56}],readings:[{value:123.456}],appliances:[{id:'a'}],profile:{name:'Cliente',utility:'Equatorial',extra:'keep'},settings:{tariff:.9,fixed:20,theme:'dark',lastAlertKey:'keep'}};
 const migrated=migrateData(original);assert.equal(original.version,2);assert.equal(migrated.version,4);
 for(const key of ['bills','readings','appliances'])original[key].forEach((item,i)=>Object.entries(item).forEach(([k,v])=>assert.deepEqual(migrated[key][i][k],v)));assert.deepEqual(migrated.profile,original.profile);
 assert.equal(migrated.settings.account.residentialRate,.9);assert.equal(migrated.settings.account.taxIncluded,'unknown');assert.equal(migrated.settings.account.otherItems.length,1);assert.equal(migrated.settings.lastAlertKey,'keep');
 assert.deepEqual(migrateData(migrated),migrated);assert.equal('tariff' in migrated.settings,false);
});
test('OCR ignora benefícios brutos/líquidos e não presume tributos ou enquadramento',()=>{
 assert.deepEqual(parseAccountText('Benefício bruto R$ 99,00\nBenefício líquido R$ 85,00\nTarifa residencial 0,97830\nIluminação pública 20,92'),{residentialRate:.9783,taxIncluded:'unknown',tariffBasis:'unknown',publicLighting:20.92});
});
test('regra atual não é aplicada a ciclos anteriores à sua vigência',()=>{
 assert.equal(priceConsumption(180,account({benefit:'social-discount',validFrom:'2025-01-01'}),{start:'2025-12-01',end:'2026-01-01'}).parts.energy,null);
});
test('valor até a leitura não usa bandeira de dias futuros e mantém cobranças do ciclo',()=>{
 const m={start:'2026-10-07',end:'2026-11-07'},a=account({benefit:'bpc',benefitAllowance:80,benefitAllowanceCycle:cycleKey(m),benefitAllowanceSource:'Fatura',taxCycle:cycleKey(m),flagMonths:{'2026-10':'green','2026-11':'red2'}});
 const p=priceConsumption(200,a,m,{through:'2026-10-24'});assert.equal(p.parts.flag,0);assert.equal(p.total,150);
});
test('composição exibida em centavos reconcilia com total sem erros binários',()=>{
 const p=price(180.12345,{residentialRate:.98765,flagMonths:{'2026-09':'yellow'}}),c=p.parts;
 assert.equal(p.total,Math.round((c.energy+c.taxes+c.flag+c.lighting+c.charges-c.discounts)*100)/100);
});

test('OCR diferencia tarifas com e sem impostos e não importa descontos brutos/líquidos',()=>{
 const parsed=parseAccountText('Tarifa residencial com tributos: 1,157477\nTarifa residencial sem tributos: 0,978301\nBenefício bruto 86,22\nBenefício líquido 66,82');
 assert.deepEqual(parsed,{residentialRate:.978301,taxIncluded:'no',tariffBasis:'unknown'});
 assert.deepEqual(parseAccountText('Tarifa residencial normal com impostos 1,157477'),{residentialRate:1.157477,taxIncluded:'yes',tariffBasis:'normal'});
});
test('OCR reconhece tarifa já reduzida e não confunde tributos de outras linhas',()=>{
 assert.deepEqual(parseAccountText('Tarifa residencial reduzida com benefício 0,55'),{residentialRate:.55,taxIncluded:'unknown',tariffBasis:'reduced'});
 assert.equal(parseAccountText('Tarifa residencial 1,157477\nTotal com tributos 299,39').taxIncluded,'unknown');
});
