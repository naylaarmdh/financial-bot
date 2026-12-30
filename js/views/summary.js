// Month and person pickers, total savings, accounts, goals, and money in and out this month.
import { $, animateMoney, progressBar } from '../dom.js';
import { decimal, escapeHtml, formatDate, goalPercent, grams, money, shortMoney } from '../format.js';
import {
  data,
  displayName,
  income,
  isSelected,
  labels,
  monthStart,
  NOT_JOINED,
  now,
  people,
  spending,
  state,
  sum,
  transactionsInMonth,
} from '../state.js';

const ALWAYS_VISIBLE = ['calendar-card', 'entries-card'];

export const renderSummary = () => {
  renderPickers();
  showCardsForSelection();
  const worth = netWorth();
  renderTotal(worth);
  renderGoals();
  renderAccounts(worth);
  renderMonthTotals();
};

const renderPickers = () => {
  $('month-name').textContent = formatDate(monthStart(state.monthOffset), { month: 'long', year: 'numeric' });
  $('month-next').disabled = !state.monthOffset;
  $('month-prev').disabled = state.monthOffset <= -5;
  const options = [[null, 'Us'], ...people().map((person, i) => [person, labels()[i]])];
  $('people').innerHTML = options
    .map(
      ([person, label]) =>
        `<button aria-pressed="${state.person === person}" data-person="${escapeHtml(person ?? '')}">${escapeHtml(label)}</button>`,
    )
    .join('');
};

const showCardsForSelection = () => {
  const notJoined = state.person === NOT_JOINED;
  $('empty-title').textContent = `${labels()[1]} hasn’t joined yet`;
  for (const card of $('dashboard').children) {
    const isSharedCard = 'shared' in card.dataset;
    card.hidden = notJoined || (!ALWAYS_VISIBLE.includes(card.id) && isSharedCard === Boolean(state.person));
  }
  $('empty-card').hidden = !notJoined;
};

const netWorth = () => {
  const accounts = data.accounts.filter(isSelected);
  const cash = accounts.filter((account) => !account.isInvestment);
  const investments = accounts.filter((account) => account.isInvestment);
  const partnerDebts = data.partnerDebts.map((debt) => ({ ...debt, name: displayName(debt.name) }));
  // What the two owe each other cancels out on the "Us" page.
  const debts = [...data.debts, ...(state.person ? partnerDebts : [])].filter(isSelected);
  const gold = data.gold.filter(isSelected);
  const goldGrams = sum(gold, (item) => item.grams);
  const balance = (account) => account.balance;

  return {
    accounts,
    cash,
    investments,
    debts,
    partnerDebts,
    gold,
    goldGrams,
    cashTotal: sum(cash, balance),
    investmentTotal: sum(investments, balance),
    goldTotal: goldGrams * data.goldPrice,
    goalTotal: sum(data.goals.flatMap((goal) => goal.people).filter(isSelected)),
    lentTotal: sum(debts, (debt) => Math.max(debt.balance, 0)),
    owedTotal: sum(debts, (debt) => Math.max(-debt.balance, 0)),
  };
};

const renderTotal = ({ accounts, cashTotal, investmentTotal, goldTotal, goalTotal, lentTotal, owedTotal }) => {
  $('total-label').textContent = state.person ? `${displayName(state.person)}’s total savings` : 'Savings now';
  animateMoney($('total'), cashTotal + investmentTotal + goldTotal + goalTotal + lentTotal - owedTotal);
  $('total-tags').innerHTML = [
    ['Accounts', cashTotal],
    ['Investments', investmentTotal],
    ['Gold', goldTotal],
    ['Goals', goalTotal],
    ['Lent out', lentTotal],
    ['Debts', -owedTotal],
  ]
    .filter(([, amount]) => amount)
    .map(([label, amount]) => `<span>${label} <b>${amount < 0 ? '-' : ''}${shortMoney(Math.abs(amount))}</b></span>`)
    .join('');

  const parts = [
    ...accounts
      .map((account) => ({ name: account.name, owner: account.person, amount: account.balance }))
      .sort(byAmount),
    { name: 'Gold', amount: goldTotal },
    { name: 'Goals', amount: goalTotal },
    { name: 'Lent', amount: lentTotal },
  ]
    .filter((part) => part.amount > 0)
    .sort(byAmount);
  const total = sum(parts);
  const percent = (part) => `${Math.round((part.amount / total) * 100)}%`;

  $('split-bar').innerHTML = parts
    .map((part) => {
      const owner = part.owner && data.people.length > 1 ? ` ${displayName(part.owner)}` : '';
      const caption = `${part.name}${owner}, ${percent(part)} of total`;
      const fits = part.amount / total >= 0.18 && part.name.length < 9;
      return `<button style="flex:${part.amount} 1 0" data-caption="${escapeHtml(caption)}" aria-label="${escapeHtml(part.name)} ${percent(part)}">${fits ? escapeHtml(part.name) : ''}</button>`;
    })
    .join('');
  $('split-caption').textContent = parts.length
    ? `Most is in ${parts[0].name}, ${percent(parts[0])} of total`
    : 'No balance yet';
};

const byAmount = (a, b) => b.amount - a.amount;
const byBalance = (a, b) => b.balance - a.balance;

const renderGoals = () => {
  $('goals-card').hidden = !data.goals.length || !state.person || state.person === NOT_JOINED;
  $('goals').innerHTML = data.goals
    .map((goal) => {
      const percent = goalPercent(goal);
      const left = goal.target - goal.saved;
      return `<div>
      <span>${escapeHtml(goal.name)}<small>${left > 0 ? `${money(left)} to go` : 'Reached 🎉'}</small></span>
      <span>${progressBar(percent)}<b>${decimal(percent)}%</b>
        <small>${money(goal.saved)} of ${money(goal.target)}</small>
        ${goal.people.map((item) => `<small>${escapeHtml(displayName(item.person))} ${money(item.amount)}</small>`).join('')}
      </span>
    </div>`;
    })
    .join('');
};

// ---------- Accounts and savings ----------
const group = (title, total, items) =>
  items
    ? `<div class="row group-heading"><h3>${title}</h3><span>${total}</span></div><div class="cards">${items}</div>`
    : '';

const profitNote = ({ balance, invested }) => {
  const profit = balance - invested;
  if (invested === null || !profit) return '';
  const percent = invested > 0 ? `, ${decimal((Math.abs(profit) / invested) * 100, 1)}%` : '';
  return `<small class="${profit > 0 ? 'good' : 'bad'}">${profit > 0 ? 'Profit' : 'Loss'} ${money(Math.abs(profit))}${percent}</small>`;
};

const reminderNote = (reminder) => {
  if (!reminder) return '';
  const date = formatDate(new Date(`${reminder.due}T00:00`), { day: 'numeric', month: 'short' });
  return `<small>${reminder.once ? 'Due' : `Payment ${reminder.number} of ${reminder.count}, ${money(reminder.amount)},`} ${date}</small>`;
};

const goldItem = ({ gold, goldGrams, goldTotal }) => {
  if (!goldGrams) return '';
  const price = goldTotal
    ? `${grams(goldGrams)} × ${money(data.goldPrice)}, world gold price`
    : `${grams(goldGrams)}, price not available yet`;
  const places = gold.some((item) => item.place)
    ? `<br>${gold.map((item) => `${escapeHtml(item.place)} ${grams(item.grams)}`).join(', ')}`
    : '';
  return `<div><span>Gold<small>${price}${places}</small></span><b>${goldTotal ? money(goldTotal) : grams(goldGrams)}</b></div>`;
};

const renderAccounts = (worth) => {
  const ownerNote = (account) => (state.person ? '' : `<small>${escapeHtml(displayName(account.person))}</small>`);
  const debtItems = (sign) =>
    worth.debts
      .filter((debt) => debt.balance * sign > 0)
      .map(
        (debt) =>
          `<div><span>${escapeHtml(debt.name)}${reminderNote(debt.reminder)}</span><b>${money(Math.abs(debt.balance))}</b></div>`,
      )
      .join('');

  const cashItems = [...worth.cash]
    .sort(byBalance)
    .map((account) => {
      const key = `${account.name}|${account.person}`;
      return `<button data-account="${escapeHtml(key)}" aria-pressed="${state.account === key}"><span>${escapeHtml(account.name)}${ownerNote(account)}</span><b>${money(account.balance)}</b></button>`;
    })
    .join('');
  const investmentItems = [...worth.investments]
    .sort(byBalance)
    .map(
      (account) =>
        `<div><span>${escapeHtml(account.name)}${ownerNote(account)}</span><span><b>${money(account.balance)}</b>${profitNote(account)}</span></div>`,
    )
    .join('');
  const betweenUs = state.person
    ? ''
    : worth.partnerDebts
        .filter((debt) => debt.balance > 0)
        .map(
          (debt) =>
            `<div><span>${escapeHtml(debt.name)}<small>Owes ${escapeHtml(displayName(debt.person))}</small></span><b>${money(debt.balance)}</b></div>`,
        )
        .join('');
  const name = state.person && escapeHtml(displayName(state.person));

  $('accounts').innerHTML =
    [
      group('Accounts and cash', money(worth.cashTotal), cashItems),
      group('Investments', money(worth.investmentTotal), investmentItems),
      group('Gold', worth.goldTotal ? money(worth.goldTotal) : '', goldItem(worth)),
      group(`Owed to ${name || 'us'}`, money(worth.lentTotal), debtItems(1)),
      group(name ? `${name} owes` : 'We owe', money(worth.owedTotal), debtItems(-1)),
      group('Between us', '', betweenUs),
    ].join('') || '<p class="muted">No accounts yet.</p>';
};

// ---------- This month ----------
const changeNote = (current, previous, { riseIsBad }) => {
  if (!previous) return '<small>First month</small>';
  const percent = Math.round(((current - previous) / previous) * 100);
  if (!percent) return '<small>Same</small>';
  return `<small class="${percent > 0 === riseIsBad ? 'bad' : 'good'}">${percent > 0 ? '▲' : '▼'} ${Math.abs(percent)}%</small>`;
};

const renderMonthTotals = () => {
  const items = transactionsInMonth(state.monthOffset);
  // Compare the running month with the same days of the month before.
  const lastDay = state.monthOffset ? 31 : now.getDate();
  const previous = transactionsInMonth(state.monthOffset - 1).filter((item) => item.date.getDate() <= lastDay);
  const spent = sum(spending(items));
  const received = sum(income(items));
  const previousSpent = sum(spending(previous));

  animateMoney($('income'), received);
  animateMoney($('spent'), spent);
  animateMoney($('net'), received - spent);
  $('income-change').innerHTML = changeNote(received, sum(income(previous)), { riseIsBad: false });
  $('spent-change').innerHTML = changeNote(spent, previousSpent, { riseIsBad: true });
  $('net-label').textContent = received >= spent ? 'Left' : 'Short';
  $('net-share').textContent = received
    ? `${Math.round(((received - spent) / received) * 100)}% of money in`
    : 'Nothing in yet';

  const difference = `${money(Math.abs(spent - previousSpent))} ${spent < previousSpent ? 'less' : 'more'} than last month${state.monthOffset ? '' : ' by this date'}`;
  $('line-title').textContent = !previousSpent
    ? 'Spending this month'
    : spent === previousSpent
      ? 'Same spending as last month'
      : difference;
};
