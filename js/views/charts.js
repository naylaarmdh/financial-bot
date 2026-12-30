// Two hand-drawn SVG charts: running total against last month, and money in and out over 6 months.
import { $, hideTooltip, showTooltip } from '../dom.js';
import { formatDate, money, shortMoney } from '../format.js';
import { daysInMonth, income, monthStart, now, spending, state, sum, transactionsInMonth } from '../state.js';

const LEFT = 52;
const TOP = 12;
const BOTTOM = 26;
const TICKS = [0, 0.25, 0.5, 0.75, 1];
const chartHeight = (svg) => Math.max(200, svg.clientHeight);

/** Rounds the top of the scale up to 1, 2, 4, 5, 8 or 10 times a power of ten. */
const niceMax = (value) => {
  const power = 10 ** Math.floor(Math.log10(value || 1));
  return [1, 2, 4, 5, 8, 10].map((step) => step * power).find((step) => step >= value);
};

const gridLines = (max, y, right) =>
  TICKS.map(
    (tick) =>
      `<path pointer-events="none" d="M${LEFT} ${y(max * tick)}H${right}" stroke="var(--${tick ? 'grid' : 'axis'})"/>
  <text x="${LEFT - 8}" y="${y(max * tick) + 4}" text-anchor="end">${shortMoney(max * tick)}</text>`,
  ).join('');

/** Running total per day; index 0 is unused so the index is the date. */
const runningTotal = (offset, lastDay) => {
  const totals = Array(lastDay + 1).fill(0);
  for (const item of spending(transactionsInMonth(offset))) totals[item.date.getDate()] += item.amount;
  for (let day = 1; day <= lastDay; day++) totals[day] += totals[day - 1];
  return totals;
};

export const renderLineChart = () => {
  const svg = $('line-chart');
  const width = svg.clientWidth;
  const height = chartHeight(svg);
  const right = 14;
  if (!width) return;

  const current = runningTotal(state.monthOffset, state.monthOffset ? daysInMonth(state.monthOffset) : now.getDate());
  const previous = runningTotal(state.monthOffset - 1, daysInMonth(state.monthOffset - 1));
  const hasPrevious = previous.at(-1) > 0;
  const today = current.length - 1;
  const lastDay = Math.max(daysInMonth(state.monthOffset), previous.length - 1);
  const max = niceMax(Math.max(current[today], previous.at(-1), 1000));

  const x = (day) => LEFT + ((day - 1) / (lastDay - 1)) * (width - LEFT - right);
  const y = (value) => TOP + (1 - value / max) * (height - TOP - BOTTOM);
  const path = (totals) =>
    totals
      .slice(1)
      .map((value, i) => `${i ? 'L' : 'M'}${x(i + 1)} ${y(value)}`)
      .join('');
  const line = (totals, color) =>
    `<path d="${path(totals)}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;

  const currentName = formatDate(monthStart(state.monthOffset), { month: 'long' });
  const previousName = formatDate(monthStart(state.monthOffset - 1), { month: 'long' });
  $('line-legend').innerHTML =
    `<span><i class="line" style="background:var(--blue)"></i>${currentName}</span>` +
    (hasPrevious ? `<span><i class="line" style="background:var(--past)"></i>${previousName}</span>` : '');
  svg.setAttribute(
    'aria-label',
    `Running total of spending. ${currentName} ${money(current[today])} by day ${today}${hasPrevious ? `, ${previousName} ${money(previous.at(-1))}.` : '.'}`,
  );

  svg.innerHTML =
    gridLines(max, y, width - right) +
    [1, 8, 15, 22, 29]
      .filter((day) => day <= lastDay)
      .map((day) => `<text x="${x(day)}" y="${height - 6}" text-anchor="middle">${day}</text>`)
      .join('') +
    (hasPrevious ? line(previous, 'var(--past)') : '') +
    `<path d="${path(current)}L${x(today)} ${y(0)}L${x(1)} ${y(0)}Z" fill="var(--blue)" opacity=".1"/>` +
    line(current, 'var(--blue)') +
    `<circle cx="${x(today)}" cy="${y(current[today])}" r="5" fill="var(--blue)" stroke="var(--solid)" stroke-width="2"/>
      <path id="crosshair" stroke="var(--ink-muted)" d=""/>`;

  let selected = today;
  const inspect = (day) => {
    selected = Math.max(1, Math.min(lastDay, day));
    $('crosshair').setAttribute('d', `M${x(selected)} ${TOP}V${height - BOTTOM}`);
    const box = svg.getBoundingClientRect();
    const values = [
      [current[selected], currentName, 'var(--blue)'],
      [hasPrevious ? previous[selected] : undefined, previousName, 'var(--past)'],
    ];
    const rows = values
      .filter(([value]) => value !== undefined)
      .map(([value, name, color]) => `<br><i style="background:${color}"></i><b>${money(value)}</b> ${name}`);
    showTooltip(
      box.left + x(selected),
      box.top + y(Math.max(current[selected] || 0, previous[selected] || 0)),
      `Up to day ${selected}${rows.join('')}`,
    );
  };
  svg.onpointermove = svg.onpointerdown = (event) => {
    const position = (event.clientX - svg.getBoundingClientRect().left - LEFT) / (width - LEFT - right);
    inspect(Math.round(position * (lastDay - 1)) + 1);
  };
  svg.onpointerleave = svg.onblur = () => {
    hideTooltip();
    $('crosshair')?.setAttribute('d', '');
  };
  svg.onkeydown = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    inspect(selected + step);
  };
};

export const renderBarChart = (onSelectMonth) => {
  const svg = $('bar-chart');
  const width = svg.clientWidth;
  const height = chartHeight(svg);
  if (!width) return;

  const months = [-5, -4, -3, -2, -1, 0].map((offset) => {
    const items = transactionsInMonth(offset);
    return {
      offset,
      name: formatDate(monthStart(offset), { month: 'short' }),
      received: sum(income(items)),
      spent: sum(spending(items)),
    };
  });
  const max = niceMax(Math.max(...months.flatMap((month) => [month.received, month.spent]), 1000));
  const y = (value) => TOP + (1 - value / max) * (height - TOP - BOTTOM);
  const slot = (width - LEFT) / 6;
  const barWidth = Math.min(24, slot * 0.32);
  const bar = (x, value, color) => {
    if (!value) return '';
    const top = y(value);
    const r = Math.min(4, y(0) - top); // rounded top corners
    return `<path fill="${color}" d="M${x} ${y(0)}V${top + r}q0 ${-r} ${r} ${-r}h${barWidth - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z"/>`;
  };

  const targets = months
    .map(
      (
        month,
        i,
      ) => `<g tabindex="0" role="button" data-index="${i}" aria-label="${month.name}: in ${money(month.received)}, out ${money(month.spent)}">
    <rect rx="12" x="${LEFT + slot * i + 2}" y="0" width="${slot - 4}" height="${height}" fill="${month.offset === state.monthOffset ? 'var(--panel-strong)' : 'transparent'}"/>
  </g>`,
    )
    .join('');
  const bars = months
    .map((month, i) => {
      const center = LEFT + slot * (i + 0.5);
      return `<g pointer-events="none">${bar(center - barWidth - 1, month.received, 'var(--blue)')}${bar(center + 1, month.spent, 'var(--orange)')}
      <text class="${month.offset === state.monthOffset ? 'current' : ''}" x="${center}" y="${height - 6}" text-anchor="middle">${month.name}</text></g>`;
    })
    .join('');
  svg.innerHTML = targets + gridLines(max, y, width) + bars;

  for (const target of svg.querySelectorAll('g[tabindex]')) {
    const month = months[target.dataset.index];
    target.onpointermove = target.onfocus = () => {
      const box = target.getBoundingClientRect();
      showTooltip(
        box.left + box.width / 2,
        box.top + y(Math.max(month.received, month.spent)),
        `${month.name}<br><i style="background:var(--blue)"></i><b>${money(month.received)}</b> in<br><i style="background:var(--orange)"></i><b>${money(month.spent)}</b> out`,
      );
    };
    target.onpointerleave = target.onblur = hideTooltip;
    target.onclick = () => onSelectMonth(month.offset);
    target.onkeydown = (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onSelectMonth(month.offset);
    };
  }

  $('month-table').innerHTML = `<tr><th>Month</th><th>In</th><th>Out</th></tr>${months
    .map((month) => `<tr><td>${month.name}</td><td>${money(month.received)}</td><td>${money(month.spent)}</td></tr>`)
    .join('')}`;
};
