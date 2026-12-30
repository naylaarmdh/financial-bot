import { escapeHtml, formatDate, money } from '../format.js';
import { data, daysInMonth, daysUntil, displayName, now } from '../state.js';
import { muted } from '../dom.js';

// Bills are listed until the end of this month, or of next month when fewer than 7 days are left.
const horizon = new Date(now.getFullYear(), now.getMonth() + (daysInMonth(0) - now.getDate() < 7 ? 2 : 1), 0);

const addMonths = (isoDate, count) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  const lastDay = new Date(year, month + count, 0).getDate();
  return new Date(year, month - 1 + count, Math.min(day, lastDay));
};

/** Bills and debt payments due before the horizon, soonest first. Without a person: for both. */
export const upcomingPayments = (person) => {
  const payments = [];

  for (const bill of data.bills) {
    if (person && bill.person && bill.person !== person) continue;
    for (let i = 0; i < 12; i++) {
      const date = addMonths(bill.due, i * (bill.yearly ? 12 : 1));
      if (date > horizon) break;
      payments.push({
        date,
        name: bill.name,
        amount: bill.amount,
        person: bill.person,
        note: bill.person ? '' : 'Shared bill',
      });
    }
  }

  for (const debt of data.debts) {
    const { reminder } = debt;
    if (debt.balance >= 0 || !reminder || (person && debt.person !== person)) continue;
    let left = -debt.balance;
    for (let i = 0; left > 0 && i < (reminder.once ? 1 : 12); i++) {
      const date = addMonths(reminder.due, i);
      if (date > horizon) break;
      const amount = reminder.once ? left : Math.min(left, reminder.amount);
      left -= amount;
      const note = reminder.once ? 'Debt' : `Payment ${reminder.number + i} of ${reminder.count}`;
      payments.push({ date, name: debt.name, amount, person: debt.person, note });
    }
  }

  return payments.sort((a, b) => a.date - b.date);
};

const dueLabel = (date) => {
  const days = daysUntil(date);
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} late`;
  if (days === 0) return 'Today';
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
};

export const paymentRow = (payment, { showPerson = false } = {}) => {
  const details = [
    showPerson && payment.person ? escapeHtml(displayName(payment.person)) : '',
    formatDate(payment.date, { day: 'numeric', month: 'short' }),
    payment.note,
  ]
    .filter(Boolean)
    .join(', ');
  return `<div class="row">
    <span><b>${escapeHtml(payment.name)}</b><small>${details}</small></span>
    <span class="align-right"><b>${payment.amount === null ? 'No amount' : money(payment.amount)}</b><small class="status ${daysUntil(payment.date) <= 3 ? 'warn' : ''}">${dueLabel(payment.date)}</small></span>
  </div>`;
};

export const noPayments = () =>
  muted(`No bills or payments saved until ${formatDate(horizon, { day: 'numeric', month: 'long' })}.`);
