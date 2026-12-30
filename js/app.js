// Draws the page and connects the controls. Every change updates `state`, then redraws what depends on it.
import { $, hideTooltip, onClick, showTooltip } from './dom.js';
import { escapeHtml } from './format.js';
import { readStorage, selectPerson, setData, state, writeStorage } from './state.js';
import { quickRanges, renderCalendar } from './views/calendar.js';
import { openCategory, renderCategories } from './views/categories.js';
import { renderBarChart, renderLineChart } from './views/charts.js';
import { renderEntries } from './views/entries.js';
import { renderInsights } from './views/insights.js';
import { renderShared } from './views/shared.js';
import { renderSummary } from './views/summary.js';

const PAGE_SIZE = 8;
const THEME_KEY = 'theme';

const renderCharts = () => {
  renderLineChart();
  renderBarChart(goToMonth);
};

const renderCards = () => {
  renderSummary();
  renderShared();
  renderInsights();
};

const renderAll = () => {
  hideTooltip();
  renderCards();
  renderCategories();
  renderCalendar();
  renderCharts();
  renderEntries();
};

const goToMonth = (offset) => {
  state.monthOffset = Math.max(-5, Math.min(0, offset));
  state.limit = PAGE_SIZE;
  // A finished range belongs to the old month; a single start date can still be extended.
  if (state.rangeEnd) state.rangeStart = state.rangeEnd = 0;
  renderAll();
};

const selectRange = (start, end) => {
  state.rangeStart = start;
  state.rangeEnd = end;
  state.limit = PAGE_SIZE;
  renderCalendar();
  renderEntries();
};

const showEntries = () => {
  state.limit = PAGE_SIZE;
  renderEntries();
  $('entries-card').scrollIntoView({ block: 'start' });
};

/** Cards above can change height, so scroll to keep the calendar in the same place. */
const keepCalendarInPlace = (update) => {
  const card = $('calendar-card');
  const before = card.getBoundingClientRect().top;
  update();
  scrollBy({ top: card.getBoundingClientRect().top - before, behavior: 'instant' });
};

const connectNavigation = () => {
  $('month-prev').onclick = () => goToMonth(state.monthOffset - 1);
  $('month-next').onclick = () => goToMonth(state.monthOffset + 1);
  onClick('people', 'button', (button) => {
    selectPerson(button.dataset.person || null);
    renderAll();
  });
  $('hide-amounts').onclick = (event) => {
    state.amountsHidden = !state.amountsHidden;
    event.currentTarget.setAttribute('aria-pressed', state.amountsHidden);
    renderAll();
  };
  $('toggle-theme').onclick = () => {
    const root = document.documentElement;
    const isDark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme:dark)').matches;
    root.dataset.theme = isDark ? 'light' : 'dark';
    writeStorage(THEME_KEY, root.dataset.theme);
  };
};

const connectCalendar = () => {
  $('calendar-prev').onclick = () => keepCalendarInPlace(() => goToMonth(state.monthOffset - 1));
  $('calendar-next').onclick = () => keepCalendarInPlace(() => goToMonth(state.monthOffset + 1));
  onClick('calendar', 'button', (button) => {
    const time = Number(button.dataset.time);
    if (!state.rangeStart || state.rangeEnd) selectRange(time, 0);
    else if (time === state.rangeStart) selectRange(0, 0);
    else selectRange(Math.min(time, state.rangeStart), Math.max(time, state.rangeStart));
  });
  onClick('quick-ranges', 'button', (button) => {
    const { start, end } = quickRanges()[button.dataset.index];
    if (state.monthOffset) keepCalendarInPlace(() => goToMonth(0));
    selectRange(start, end);
  });
  onClick('range-result', '[data-show-entries]', showEntries);
  onClick('range-result', '[data-clear]', () => selectRange(0, 0));
};

const connectCards = () => {
  const splitBar = $('split-bar');
  splitBar.addEventListener('pointerover', (event) => {
    const part = event.target.closest('[data-caption]');
    if (!part) return;
    const box = part.getBoundingClientRect();
    showTooltip(box.left, box.top, escapeHtml(part.dataset.caption));
  });
  splitBar.addEventListener('pointerleave', hideTooltip);
  onClick('split-bar', 'button', (button) => {
    $('split-caption').textContent = button.dataset.caption;
  });

  onClick('accounts', 'button', (button) => {
    state.account = state.account === button.dataset.account ? '' : button.dataset.account;
    renderSummary();
    renderInsights();
    if (state.account) showEntries();
    else renderEntries();
  });
  for (const id of ['category-list', 'shared-spending-list'])
    onClick(id, '[data-category]', (button) => openCategory(button.dataset.category));

  onClick('charts-card', '[data-chart]', (button) => {
    for (const tab of document.querySelectorAll('[data-chart]')) tab.setAttribute('aria-pressed', tab === button);
    for (const panel of document.querySelectorAll('[data-panel]'))
      panel.hidden = panel.dataset.panel !== button.dataset.chart;
    renderCharts();
  });
};

const connectDrawer = () => {
  const drawer = $('drawer');
  onClick('drawer', '.close', () => drawer.close());
  onClick('drawer', '[data-see-all]', () => {
    state.category = drawer.dataset.category;
    drawer.close();
    showEntries();
  });
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) drawer.close();
  });
};

const connectEntries = () => {
  $('search').oninput = (event) => {
    state.search = event.target.value.trim();
    state.limit = PAGE_SIZE;
    renderEntries();
  };
  $('show-more').onclick = () => {
    state.limit += 30;
    renderEntries();
  };
  onClick('filters', 'button', (button) => {
    if (button.dataset.filter === 'range') state.rangeStart = state.rangeEnd = 0;
    else state[button.dataset.filter] = '';
    renderCards();
    renderCalendar();
    renderEntries();
  });
};

export const applySavedTheme = () => {
  const theme = readStorage(THEME_KEY);
  if (theme) document.documentElement.dataset.theme = theme;
};

export const startDashboard = (data) => {
  setData(data);
  connectNavigation();
  connectCalendar();
  connectCards();
  connectDrawer();
  connectEntries();
  renderAll();

  const observer = new ResizeObserver(renderCharts);
  observer.observe($('line-chart'));
  observer.observe($('bar-chart'));
  addEventListener('scroll', hideTooltip, { passive: true });
};
