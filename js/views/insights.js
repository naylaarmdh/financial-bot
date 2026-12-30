// Personal page: what's due, how the budgets are doing, and what changed from last month.
import { $, foldAfter, muted, progressBar } from '../dom.js';
import { escapeHtml, formatDate, money, plural, shortMoney } from '../format.js';
import {
  data,
  daysInMonth,
  isSelected,
  monthStart,
  NOT_JOINED,
  now,
  spending,
  state,
  sum,
  transactionsBetween,
  transactionsInMonth,
} from '../state.js';
import { noPayments, paymentRow, upcomingPayments } from './bills.js';
import { renderPockets } from './pockets.js';

export const renderInsights = () => {
  if (!state.person) return;
  const showsToday = !state.monthOffset && state.person !== NOT_JOINED;
  $('living-card').hidden = $('due-card').hidden = !showsToday;
  renderPockets();
  renderDue();
  renderBudgets();
  renderChanges();
};

const renderDue = () => {
  const payments = upcomingPayments(state.person);
  $('due-title').textContent = payments.length ? 'What’s due' : 'Nothing due';
  $('due-list').innerHTML =
    foldAfter(
      payments.map((payment) => paymentRow(payment)),
      3,
      'more',
    ) || noPayments();
};

// ---------- Budgets ----------
const renderBudgets = () => {
  // Shared budgets count both people's spending, so this can't use the per-person list.
  const items = spending(transactionsBetween(monthStart(state.monthOffset), monthStart(state.monthOffset + 1)));
  const spentOn = (category, person) =>
    sum(items.filter((item) => item.category === category && (!person || item.person === person)));
  const budgets = [
    ...data.personalBudgets
      .filter(isSelected)
      .map((budget) => ({ ...budget, spent: spentOn(budget.category, budget.person) })),
    ...data.sharedBudgets.map((budget) => ({ ...budget, spent: spentOn(budget.category), isShared: true })),
  ]
    .map((budget) => ({ ...budget, used: budget.spent / budget.amount }))
    .sort((a, b) => b.used - a.used);

  $('budget-list').innerHTML =
    foldAfter(budgets.map(budgetItem), 3, 'more') ||
    muted('No budgets yet. Type "budget coffee 100rb" in the bot to make one.');
};

/** Day of the month the budget runs out at the current pace, or null if it's too early to tell. */
const runsOutOn = ({ amount, spent, used }, day) =>
  !state.monthOffset && day >= 7 && used < 1 && spent ? Math.ceil(amount / (spent / day)) : null;

const budgetItem = (budget) => {
  const { category, amount, spent, used, isShared } = budget;
  const lastDay = daysInMonth(state.monthOffset);
  const today = state.monthOffset ? lastDay : now.getDate();
  const endsOn = runsOutOn(budget, today);
  const tooFast = endsOn !== null && endsOn < lastDay;

  let status = ['ok', 'On track'];
  if (used > 1) status = ['warn', '🚨 Over'];
  else if (used >= 0.8) status = ['warn', '⚠️ Almost used up'];
  else if (tooFast) status = ['', 'A bit fast'];

  let outlook = '';
  if (!state.monthOffset && used <= 1) {
    if (tooFast) outlook = `. At this pace it runs out on day ${endsOn}`;
    else if (lastDay > today) outlook = `, ${plural(lastDay - today, 'day')} to go`;
  }

  return `<div>
    <div class="row"><b>${escapeHtml(category)}${isShared ? ' <small class="inline">shared</small>' : ''}</b><span class="status ${status[0]}">${status[1]}</span></div>
    ${progressBar(used * 100, { warn: used >= 0.8 })}
    <small>${used > 1 ? `${money(spent - amount)} over` : `${money(amount - spent)} left of`} ${money(amount)}${outlook}</small>
  </div>`;
};

// ---------- What changed ----------
/** Map of key -> { name, count, total }. */
const groupBy = (items, keyOf) => {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    const entry = groups.get(key) ?? { name: item.name, count: 0, total: 0 };
    entry.count++;
    entry.total += item.amount;
    groups.set(key, entry);
  }
  return groups;
};

const renderChanges = () => {
  const current = spending(transactionsInMonth(state.monthOffset));
  const previous = spending(transactionsInMonth(state.monthOffset - 1)).filter(
    (item) => state.monthOffset || item.date.getDate() <= now.getDate(),
  );

  const after = groupBy(current, (item) => item.category);
  const before = groupBy(previous, (item) => item.category);
  const changes = [...new Set([...after.keys(), ...before.keys()])]
    .map((category) => {
      const to = after.get(category)?.total || 0;
      const from = before.get(category)?.total || 0;
      return { category, from, to, change: to - from };
    })
    .sort((a, b) => b.change - a.change);

  const rise = previous.length && changes[0]?.change > 0 ? changes[0] : null;
  const drop = previous.length && changes.at(-1)?.change < 0 ? changes.at(-1) : null;
  const frequent = [
    ...groupBy(
      current.filter((item) => item.name),
      (item) => item.name.toLowerCase(),
    ).values(),
  ]
    .filter((item) => item.count >= 3)
    .sort((a, b) => b.count - a.count || b.total - a.total)[0];
  const biggest = current.reduce((top, item) => (!top || item.amount > top.amount ? item : top), null);

  const row = (title, note, value, className = '') =>
    `<div class="row"><span><b>${escapeHtml(title)}</b><small>${note}</small></span><span class="align-right ${className}"><b>${value}</b></span></div>`;

  $('changes-title').textContent = previous.length ? 'What changed from last month' : 'This month so far';
  $('changes-list').innerHTML =
    [
      rise &&
        row(
          rise.category,
          `Biggest rise, ${shortMoney(rise.from)} to ${shortMoney(rise.to)}`,
          `▲ ${money(rise.change)}`,
          'bad',
        ),
      drop &&
        row(
          drop.category,
          `Biggest drop, ${shortMoney(drop.from)} to ${shortMoney(drop.to)}`,
          `▼ ${money(-drop.change)}`,
          'good',
        ),
      frequent &&
        row(
          frequent.name,
          `Most often, ${frequent.count} times, average ${shortMoney(frequent.total / frequent.count)}`,
          money(frequent.total),
        ),
      biggest &&
        row(
          biggest.name || biggest.category,
          `Biggest, ${formatDate(biggest.date, { day: 'numeric', month: 'short' })}`,
          money(biggest.amount),
        ),
    ]
      .filter(Boolean)
      .join('') || muted('No spending yet.');
};
