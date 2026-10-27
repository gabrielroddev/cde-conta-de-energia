import { FLAGS, flagRate, validDate } from './billing.js';

// Bill metadata belongs to the billed cycle. It never changes the bill total or
// the monthly scenarios in account.flagMonths used for the next forecast.
export const BILL_FLAGS = [...FLAGS, ['mixed', 'Mais de uma bandeira no ciclo']];

export function billFlagReference(bill, today) {
  const color = bill.flag || 'unknown';
  const label = BILL_FLAGS.find(([id]) => id === color)?.[1] || 'Não informada';
  if (color === 'unknown') return { color, label, rate: null, text: 'Escolha a bandeira indicada na fatura. Se não encontrar, deixe como não informada.' };
  if (color === 'mixed') return { color, label, rate: null, text: 'Esta conta tem mais de uma bandeira. Confira os períodos e valores discriminados na fatura; não aplicamos uma única cor ao ciclo inteiro.' };
  const date = validDate(bill.readingDate) ? bill.readingDate : today;
  const rate = flagRate(color, date);
  const startRate = validDate(bill.previousReadingDate) ? flagRate(color, bill.previousReadingDate) : rate;
  if (rate === null || startRate !== rate) return { color, label, rate: null, text: 'Confira o adicional nos períodos desta fatura: não há uma única tarifa de bandeira confirmada para todo o ciclo.' };
  const br = (value, digits) => value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const text = rate === 0 ? 'Sem adicional de bandeira.' : `R$ ${br(rate, 5)}/kWh · R$ ${br(rate * 100, 3)} a cada 100 kWh. Antes de tributos e eventuais benefícios.`;
  return { color, label, rate, text };
}
