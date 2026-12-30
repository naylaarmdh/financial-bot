// Daily totals, and a date range picker: the first tap sets the start, the second the end.
import { $ } from '../dom.js';
import { escapeHtml, formatDate, money, plural, rangeLabel, shortMoney } from '../format.js';
import {
  data,
  daysInMonth,
  displayName,
  income,
  monthStart,
  now,
  selectedRange,
  spending,
  startOfDay,
  state,
  sum,
  totalsByCategory,
  transactionsInMonth,
  transactionsInRange,
} from '../state.js';
import { categoryColor } from './categories.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const mondayIndex = (date) => (date.getDay() + 6) % 7;

export const quickRanges = () => {
  const today = startOfDay(now).getTime();
  const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
  return [
    { label: 'Today', start: today, end: 0 },
    { label: 'Last 7 days', start: weekAgo, end: today },
    { label: 'This month', start: monthStart(0).getTime(), end: today },
  ];
};

export const renderCalendar = () => {
  const first = monthStart(state.monthOffset);
  $('calendar-title').textContent = formatDate(first, { month: 'long', year: 'numeric' });
  $('calendar-next').disabled = !state.monthOffset;
  $('calendar-prev').disabled = state.monthOffset <= -5;

  const spent = Array(32).fill(0);
  const received = Array(32).fill(0);
  for (const item of transactionsInMonth(state.monthOffset))
    (item.type === 'out' ? spent : received)[item.date.getDate()] += item.amount;

  const days = Array.from({ length: daysInMonth(state.monthOffset) }, (_, i) =>
    dayButton(first, i + 1, spent[i + 1], received[i + 1]),
  );
  $('calendar').innerHTML = WEEKDAYS.map((name) => `<span>${name}</span>`).join('') + days.join('');
  $('quick-ranges').innerHTML = quickRanges()
    .map(({ label, start, end }, i) => {
      const isActive = state.rangeStart === start && (state.rangeEnd || state.rangeStart) === (end || start);
      return `<button data-index="${i}" aria-pressed="${isActive}">${label}</button>`;
    })
    .join('');
  renderRange();
};

const dayButton = (first, day, spent, received) => {
  const date = new Date(first.getFullYear(), first.getMonth(), day);
  const time = date.getTime();
  const [start, end] = selectedRange() ?? [];
  const isEdge = time === start || time === end;
  const isInside = time >= start && time <= end;
  const weekday = mondayIndex(date);
  const classes = [
    isEdge && 'range-edge',
    isInside && start !== end && 'in-range',
    (weekday === 0 || day === 1 || time === start) && 'round-left',
    (weekday === 6 || day === daysInMonth(state.monthOffset) || time === end) && 'round-right',
    time === startOfDay(now).getTime() && 'today',
  ]
    .filter(Boolean)
    .join(' ');
  return `<button data-time="${time}" class="${classes}" ${time > now ? 'disabled' : ''} aria-pressed="${isInside}"
    aria-label="${formatDate(date, { day: 'numeric', month: 'long' })}, out ${money(spent)}, in ${money(received)}"
    ${day === 1 ? `style="grid-column:${weekday + 1}"` : ''}>${day}${spent ? `<small>${shortMoney(spent)}</small>` : ''}${received ? `<small class="good">+${shortMoney(received)}</small>` : ''}</button>`;
};

const renderRange = () => {
  const range = selectedRange();
  if (!range) {
    $('range-result').innerHTML =
      '<p class="muted">Tap a start date, then an end date, to see how much came in and went out.</p>';
    return;
  }
  const items = transactionsInRange();
  const spent = spending(items);
  const total = sum(spent);
  const days = Math.round((range[1] - range[0]) / 864e5) + 1;
  const average = days > 1 && total && state.person ? `, average ${money(total / days)} spent a day` : '';
  const hint = state.rangeEnd ? '' : '. Tap another date to pick a range.';

  const totals = state.person
    ? inOutTotals(items)
    : data.people
        .map(
          (person) =>
            `<p class="range-person">${escapeHtml(displayName(person))}</p>${inOutTotals(items.filter((item) => item.person === person))}`,
        )
        .join('');
  const topCategories = [...totalsByCategory(spent)]
    .slice(0, 3)
    .map(
      ([category, amount]) =>
        `<div class="row"><span><i class="dot" style="background:${categoryColor(category)}"></i>${escapeHtml(category)}</span><span>${money(amount)}</span></div>`,
    )
    .join('');

  $('range-result').innerHTML = `<h3>${rangeLabel()}</h3>
    <p class="muted">${plural(days, 'day')}${average}${hint}</p>
    ${totals}
    <div class="rows">${topCategories}</div>
    <div class="actions">
      ${items.length ? `<button class="button" data-show-entries>See ${plural(items.length, 'entry', 'entries')}</button>` : ''}
      <button class="button" data-clear>Clear</button>
    </div>`;
};

const inOutTotals = (items) => {
  const received = sum(income(items));
  const spent = sum(spending(items));
  return `<div class="three-up">
    <div><small>In</small><b class="good">${money(received)}</b></div>
    <div><small>Out</small><b>${money(spent)}</b></div>
    <div><small>${received >= spent ? 'Left' : 'Short'}</small><b>${money(Math.abs(received - spent))}</b></div>
  </div>`;
};
