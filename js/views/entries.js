// The searchable list of transactions.
import { $ } from '../dom.js';
import { escapeHtml, formatDate, money, plural, rangeLabel } from '../format.js';
import {
  data,
  displayName,
  monthStart,
  selectedRange,
  spending,
  startOfDay,
  state,
  sum,
  transactionsInMonth,
  transactionsInRange,
} from '../state.js';

export const transactionRow = (item) => {
  const isIncome = item.type === 'in';
  const details = [item.category, item.account, ...(data.people.length > 1 ? [displayName(item.person)] : [])];
  return `<div class="row transaction">
    <span><b>${escapeHtml(item.name)}</b><small>${escapeHtml(details.join(', '))}</small></span>
    <span class="${isIncome ? 'good' : ''}">${isIncome ? '+' : ''}${money(item.amount)}</span>
  </div>`;
};

const matchesFilters = (item) =>
  (!state.category || item.category === state.category) &&
  (!state.account || `${item.account}|${item.person}` === state.account) &&
  `${item.name} ${item.category} ${item.account}`.toLowerCase().includes(state.search.toLowerCase());

export const renderEntries = () => {
  const range = selectedRange();
  const items = (range ? transactionsInRange() : transactionsInMonth(state.monthOffset)).filter(matchesFilters);
  const period = range ? rangeLabel() : formatDate(monthStart(state.monthOffset), { month: 'long' });
  $('entries-title').textContent = `${plural(items.length, 'entry', 'entries')}, ${period}`;

  const filters = [
    ['category', state.category],
    ['account', state.account.split('|')[0]],
    ['range', range && rangeLabel('short')],
  ];
  $('filters').innerHTML = filters
    .filter(([, label]) => label)
    .map(
      ([name, label]) =>
        `<button class="chip" data-filter="${name}" aria-label="Remove filter ${escapeHtml(label)}">${escapeHtml(label)} ✕</button>`,
    )
    .join('');

  const dayOf = (item) => startOfDay(item.date).getTime();
  let currentDay = null;
  $('entries').innerHTML =
    items
      .slice(0, state.limit)
      .map((item) => {
        if (dayOf(item) === currentDay) return transactionRow(item);
        currentDay = dayOf(item);
        const spentThatDay = sum(spending(items).filter((other) => dayOf(other) === currentDay));
        return `<div class="day-heading"><span>${formatDate(item.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span>${money(spentThatDay)}</span></div>${transactionRow(item)}`;
      })
      .join('') || '<p class="muted no-entries">No matching entries.</p>';
  $('show-more').hidden = items.length <= state.limit;
};
