// Living money, monthly bills and savings. The period starts over whenever money comes in, not on the 1st.
import { $, animateMoney, muted, progressBar, setText } from '../dom.js';
import { escapeHtml, money } from '../format.js';
import { data, state } from '../state.js';

const LONGEST_WEEK = 8; // weekly money can arrive a day late

export const renderPockets = () => {
  const pockets = data.pockets.find((item) => item.person === state.person);
  if (!pockets) {
    setText($('living-left'), 'Not set up');
    $('pockets').innerHTML = muted(
      'Type <b>pockets</b> in the bot to set up living money, monthly bills, and savings.',
    );
    return;
  }

  const { left, allowance } = pockets.week ?? pockets;
  const percent = allowance ? Math.min(100, Math.max(0, (left / allowance) * 100)) : 0;
  const advice = adviceFor(pockets, left);
  animateMoney($('living-left'), left);

  $('pockets').innerHTML = [
    progressBar(percent, { warn: percent <= 20 }),
    muted(periodNote(pockets, left, allowance)),
    transfersToDo(pockets),
    advice && `<p class="advice">${advice}</p>`,
    `<div class="tags">${pockets.livingAccounts.map((account) => `<span>${escapeHtml(account.name)} <b>${money(account.balance)}</b></span>`).join('')}</div>`,
    monthlyBills(pockets),
    savings(pockets),
  ]
    .filter(Boolean)
    .join('');
};

const periodNote = ({ week, day }, left, allowance) => {
  if (week) return `Week ${week.number}, ${money(allowance)} per week`;
  return `Day ${day}, ${left <= allowance ? `${money(allowance - left)} used of` : 'set at'} ${money(allowance)}`;
};

const adviceFor = (pockets, left) => {
  if (left <= 0) return pockets.week ? 'This week’s money is used up.' : 'Living money is used up.';
  if (pockets.week) return `This month: <b>${money(pockets.left)}</b> left of ${money(pockets.allowance)}.`;
  if (pockets.rhythm !== 'week') return '';
  const daysLeft = LONGEST_WEEK - pockets.day + 1;
  if (daysLeft <= 0) return 'The next money hasn’t come in yet, so use what’s left for now.';
  return `About <b>${money(Math.floor(left / daysLeft / 1000) * 1000)} a day</b> lasts until day ${LONGEST_WEEK}.`;
};

const transfersToDo = ({ move, send }) => {
  const step = (verb, transfer) =>
    transfer &&
    `${verb} <b>${money(transfer.amount)}</b> from ${escapeHtml(transfer.from)} to ${escapeHtml(transfer.to)}`;
  const steps = [step('Move', move), step('Send', send)].filter(Boolean);
  return steps.length
    ? `<p class="todo">${steps.map((text, i) => (steps.length > 1 ? `${i + 1}. ${text}` : text)).join('<br>')}</p>`
    : '';
};

const monthlyBills = (pockets) => {
  if (!pockets.monthlyBills.length) return '';
  const unpaid = escapeHtml(
    pockets.monthlyBills
      .filter((bill) => !bill.paid)
      .map((bill) => bill.name)
      .join(', '),
  );
  const status = !unpaid
    ? 'All paid'
    : pockets.billsShort
      ? `${money(pockets.billsShort)} short for ${unpaid}`
      : `Enough for ${unpaid}`;
  const billStatus = (bill) => {
    if (bill.paid) return '✓ Paid';
    return bill.times > 1 ? `Paid ${bill.timesPaid} of ${bill.times} times` : 'Not paid yet';
  };
  return `<div class="pocket"><span><b>Monthly bills</b><small>In ${escapeHtml(pockets.savingsAccount)}. ${status}</small></span><b>${money(pockets.billsSaved)}</b></div>
    <details><summary>Monthly bills, ${money(pockets.billsPerIncome)} each time money comes in</summary><div class="rows">
      ${pockets.monthlyBills.map((bill) => `<div class="row"><span>${escapeHtml(bill.name)}<small>${billStatus(bill)}</small></span><span>${money(bill.amount)}</span></div>`).join('')}
    </div></details>`;
};

const savings = ({ savingsAccount, savings: total, newSavings, send }) => {
  const added = newSavings && !send ? ` +${money(newSavings)} from the last money in` : '';
  return `<div class="pocket"><span><b>Savings</b><small>In ${escapeHtml(savingsAccount)}.${added}</small></span><b>${money(total)}</b></div>`;
};
