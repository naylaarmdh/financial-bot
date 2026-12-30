import { money } from './format.js';
import { state } from './state.js';

export const $ = (id) => document.getElementById(id);

/** Calls the handler with the closest element matching the selector inside #id. */
export const onClick = (id, selector, handler) => {
  $(id).addEventListener('click', (event) => {
    const target = event.target.closest(selector);
    if (target) handler(target);
  });
};

// ---------- Tooltip ----------
export const showTooltip = (x, y, html) => {
  const tooltip = $('tooltip');
  tooltip.innerHTML = html;
  tooltip.hidden = false;
  const box = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - box.width - 8))}px`;
  tooltip.style.top = `${Math.max(8, y - box.height - 12)}px`;
};
export const hideTooltip = () => {
  $('tooltip').hidden = true;
};

// ---------- Counting numbers ----------
const DURATION = 500;
const motionAllowed = !matchMedia('(prefers-reduced-motion:reduce)').matches;
const running = new WeakMap(); // element -> { value, token }

/** Shows an amount and counts up or down from the previous one. */
export const animateMoney = (element, value) => {
  const previous = running.get(element)?.value || 0;
  const token = {};
  running.set(element, { value, token });
  element.textContent = money(value);
  if (!motionAllowed || state.amountsHidden || previous === value || document.hidden) return;

  const isCurrent = () => running.get(element)?.token === token;
  const start = performance.now();
  const step = (time) => {
    if (!isCurrent()) return;
    const progress = Math.max(0, Math.min(1, (time - start) / DURATION));
    element.textContent = money(previous + (value - previous) * (1 - (1 - progress) ** 3));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // Frames can stop in a background tab, so make sure it ends on the real value.
  setTimeout(() => {
    if (!isCurrent()) return;
    running.set(element, { value });
    element.textContent = money(value);
  }, DURATION + 200);
};

/** Replaces an animated amount with plain text. */
export const setText = (element, text) => {
  running.delete(element);
  element.textContent = text;
};

// ---------- Shared markup ----------
export const muted = (text) => `<p class="muted">${text}</p>`;

export const progressBar = (percent, { warn = false } = {}) =>
  `<span class="progress"><i style="width:${Math.min(100, percent)}%${warn ? ';background:var(--orange)' : ''}"></i></span>`;

/** Shows the first items and folds the rest. */
export const foldAfter = (items, count, label) => {
  const rest = items.slice(count);
  return (
    items.slice(0, count).join('') +
    (rest.length ? `<details><summary>${rest.length} ${label}</summary><div>${rest.join('')}</div></details>` : '')
  );
};
