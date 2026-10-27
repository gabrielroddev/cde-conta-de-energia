import test from 'node:test';
import assert from 'node:assert/strict';
import { BILL_FLAGS, billFlagReference } from '../src/bill-flags.js';
import { blankData, validateBill, syncBillMeter, forecast } from '../src/domain.js';
import { migrateData, defaultAccount } from '../src/billing.js';

const bill = (flag) => ({ id:'b1', month:'2026-09', amount:350.75, kwh:300, previousReading:1000, reading:1300, previousReadingDate:'2026-08-07', readingDate:'2026-09-07', nextReadingDate:'2026-10-07', due:'2026-09-28', flag });

test('bandeiras atuais mantêm cinco casas no kWh e três casas por 100 kWh', () => {
  for (const [color, rate, per100] of [['green',0,''],['yellow',.01885,'1,885'],['red1',.04463,'4,463'],['red2',.07877,'7,877']]) {
    const ref = billFlagReference(bill(color), '2026-10-27');
    assert.equal(ref.rate, rate);
    assert.ok(ref.text.includes(per100));
    if (rate) assert.ok(ref.text.includes(rate.toLocaleString('pt-BR', { minimumFractionDigits:5 })));
  }
  assert.equal(BILL_FLAGS.some(([id]) => id === 'scarcity'), false);
});

test('fatura antiga usa adicional histórico e sinaliza mudança de vigência no ciclo', () => {
  const historical = {...bill('yellow'), previousReadingDate:'2024-02-01', readingDate:'2024-03-01'};
  assert.equal(billFlagReference(historical).rate, .02989);
  const transition = {...historical, readingDate:'2024-04-07', previousReadingDate:'2024-03-07'};
  assert.equal(billFlagReference(transition).rate, null);
  assert.match(billFlagReference(transition).text, /períodos/);
});

test('ausência de bandeira e ciclo misto não viram bandeira verde', () => {
  for (const flag of [undefined, 'unknown', 'mixed']) assert.equal(billFlagReference(bill(flag)).rate, null);
  assert.match(billFlagReference(bill('mixed')).text, /mais de uma/);
  assert.equal(billFlagReference({flag:'yellow'}, '2026-10-27').rate, .01885);
});

test('cadastro valida todas as escolhas e rejeita bandeira inválida', () => {
  for (const [flag] of BILL_FLAGS) assert.equal(validateBill(blankData(), bill(flag)), null);
  assert.equal(validateBill(blankData(), bill(undefined)), null);
  assert.match(validateBill(blankData(), bill('scarcity')), /bandeira/);
});

test('salvar e editar bandeira preserva total, medidor e previsão mensal', () => {
  const data = blankData();
  data.settings.account = {...defaultAccount(), provider:'Teste', state:'PA', reference:'Exemplo de teste', residentialRate:1, tariffBasis:'normal', validFrom:'2026-01-01', validTo:'2026-12-31', taxIncluded:'no', taxMode:'exempt', flagIncluded:'no', benefit:'none', publicLighting:0, flagMonths:{'2026-09':'green','2026-10':'green'}};
  data.bills = [bill('yellow')];
  syncBillMeter(data);
  data.readings = [{id:'r1', date:'2026-09-17', value:1400}];
  const before = forecast(data), account = structuredClone(data.settings.account);
  data.bills[0].flag = 'red2';
  syncBillMeter(data);
  const saved = migrateData(JSON.parse(JSON.stringify(data)));
  assert.equal(saved.bills[0].flag, 'red2');
  assert.equal(saved.bills[0].amount, 350.75);
  assert.equal(saved.bills[0].kwh, 300);
  assert.deepEqual(saved.settings.account, account);
  assert.equal(forecast(saved).kwh, before.kwh);
  assert.equal(forecast(saved).amount, before.amount);
  assert.equal(forecast(saved).pricing.parts.flag, 0);
});

test('reabertura preserva faturas sem o novo campo e dados de todas as bandeiras', () => {
  const data = blankData(), old = bill(undefined);
  delete old.flag;
  data.bills = [old, ...BILL_FLAGS.map(([flag]) => bill(flag))];
  const saved = migrateData(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(saved.bills, data.bills);
  assert.equal('flag' in saved.bills[0], false);
});
