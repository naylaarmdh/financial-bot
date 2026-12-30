// Spending by category: donut, list, and the drawer with one category's details.
import { $ } from '../dom.js';
import { escapeHtml, formatDate, money, plural, share, shortMoney } from '../format.js';
import { data, monthStart, spending, state, sum, totalsByCategory, transactionsInMonth } from '../state.js';
import { transactionRow } from './entries.js';

const RADIUS = 80;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 2.5;
const OTHER_COLOR = 'var(--past)';

// Colors stay the same in every month and for both people: the six largest get one, the rest are gray.
let colored;
const coloredCategories = () =>
  (colored ??= [
    ...totalsByCategory(spending(data.transactions).filter((item) => item.category !== 'Other')).keys(),
  ].slice(0, 6));

export const categoryColor = (category) => {
  const index = coloredCategories().indexOf(category);
  return index < 0 ? OTHER_COLOR : `var(--category-${index + 1})`;
};

export const renderCategories = () => {
  const totals = [...totalsByCategory(spending(transactionsInMonth(state.monthOffset)))];
  const total = sum(totals, ([, amount]) => amount);
  renderDonut(totals, total);
  $('category-list').innerHTML =
    totals
      .map(
        ([category, amount]) => `<li><button data-category="${escapeHtml(category)}"><span class="row">
    <span><i class="dot" style="background:${categoryColor(category)}"></i>${escapeHtml(category)}</span>
    <span><b>${money(amount)}</b><small>${share(amount, total)}</small></span>
  </span></button></li>`,
      )
      .join('') || '<li class="muted">No spending yet.</li>';
};

const donutSlices = (totals) => {
  const amounts = new Map(totals);
  const slices = coloredCategories()
    .filter((category) => amounts.get(category))
    .map((category) => ({ label: category, category, amount: amounts.get(category), color: categoryColor(category) }));
  const others = totals.filter(([category]) => !coloredCategories().includes(category));
  if (others.length) {
    const only = others.length === 1 ? others[0][0] : null;
    slices.push({
      label: only ?? 'Other categories',
      category: only,
      amount: sum(others, ([, amount]) => amount),
      color: OTHER_COLOR,
    });
  }
  return slices;
};

const renderDonut = (totals, total) => {
  const donut = $('donut');
  const [svg, center] = donut.children;
  donut.hidden = !total;
  if (!total) return;

  const slices = donutSlices(totals);
  let offset = 0;
  svg.setAttribute(
    'aria-label',
    `Spending by category: ${slices.map((slice) => `${slice.label} ${share(slice.amount, total)}`).join(', ')}`,
  );
  svg.innerHTML = slices
    .map((slice, i) => {
      const length = (slice.amount / total) * CIRCUMFERENCE;
      const visible = slices.length > 1 ? Math.max(length - GAP, 1) : CIRCUMFERENCE;
      const circle = `<circle data-index="${i}" cx="100" cy="100" r="${RADIUS}" stroke="${slice.color}" stroke-dasharray="${visible} ${CIRCUMFERENCE}" stroke-dashoffset="${-offset}"/>`;
      offset += length;
      return circle;
    })
    .join('');

  const highlight = (index) => {
    const slice = slices[index];
    const [label, amount, note] = center.children;
    label.textContent = slice?.label ?? 'Total spent';
    amount.textContent = money(slice?.amount ?? total);
    note.textContent = slice ? share(slice.amount, total) : plural(totals.length, 'category', 'categories');
    svg.querySelectorAll('circle').forEach((circle, i) => circle.classList.toggle('active', i === index));
  };
  highlight(-1);
  svg.onpointerover = svg.onpointerdown = (event) => highlight(Number(event.target.dataset.index ?? -1));
  svg.onpointerleave = (event) => {
    if (event.pointerType === 'mouse') highlight(-1);
  };
  svg.onclick = (event) => {
    // On touch screens a tap only highlights; the list below opens the drawer.
    const category = slices[event.target.dataset.index]?.category;
    if (category && matchMedia('(hover:hover)').matches) openCategory(category);
  };
};

export const openCategory = (category) => {
  const inCategory = (offset) => spending(transactionsInMonth(offset)).filter((item) => item.category === category);
  const months = [-5, -4, -3, -2, -1, 0].map((offset) => ({
    offset,
    name: formatDate(monthStart(offset), { month: 'short' }),
    amount: sum(inCategory(offset)),
  }));
  const largest = Math.max(...months.map((month) => month.amount), 1);
  const items = inCategory(state.monthOffset).sort((a, b) => b.amount - a.amount);
  const total = sum(items);

  const drawer = $('drawer');
  drawer.innerHTML = `<button class="close" aria-label="Close">✕</button>
    <h2 id="drawer-title">${escapeHtml(category)}</h2>
    <p class="big">${money(total)}</p>
    <p class="muted">${plural(items.length, 'time')} in ${formatDate(monthStart(state.monthOffset), { month: 'long' })}, average ${money(total / (items.length || 1))}</p>
    <div class="mini-chart">${months.map((month) => `<div class="${month.offset === state.monthOffset ? 'current' : ''}"><span>${month.amount ? shortMoney(month.amount) : ''}</span><i style="height:${(month.amount / largest) * 70}%"></i>${month.name}</div>`).join('')}</div>
    <h2 class="drawer-heading">Biggest</h2>
    ${items.slice(0, 8).map(transactionRow).join('')}
    <button class="button" data-see-all>See all ${plural(items.length, 'entry', 'entries')}</button>`;
  drawer.dataset.category = category;
  if (!drawer.open) drawer.showModal();
};
