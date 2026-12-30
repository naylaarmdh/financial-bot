import { selectedRange, state } from './state.js';

// Amounts use the Indonesian format (Rp50.000, 1,5jt); dates and text are English.

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt()};`);

export const money = (amount) => {
  if (state.amountsHidden) return 'Rp•••••';
  return `${amount < 0 ? '-' : ''}Rp${Math.abs(Math.round(amount)).toLocaleString('id-ID')}`;
};

/** 1500000 -> "1,5jt" (jt = million), 25000 -> "25rb" (rb = thousand). */
export const shortMoney = (amount) => {
  if (state.amountsHidden) return '••';
  if (amount >= 1e6) return `${decimal(amount / 1e6, 1)}jt`;
  if (amount >= 1e3) return `${Math.round(amount / 1e3)}rb`;
  return String(amount);
};

export const decimal = (value, digits) => value.toLocaleString('id-ID', { maximumFractionDigits: digits });
export const grams = (value) => `${decimal(value, 4)} ${value === 1 ? 'gram' : 'grams'}`;
export const formatDate = (date, options) => date.toLocaleDateString('en-GB', options);
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Share of a total, for example "23%" or "<1%". */
export const share = (value, total) => {
  const percent = (value / total) * 100;
  return percent && percent < 1 ? '<1%' : `${Math.round(percent)}%`;
};

/** Goal progress, rounded down so 99.9% never reads as done. */
export const goalPercent = (goal) => {
  const percent = (goal.saved / goal.target) * 100;
  return percent < 10 ? Math.floor(percent * 10) / 10 : Math.floor(percent);
};

/** The selected calendar range, for example "1–9 December". */
export const rangeLabel = (month = 'long') => {
  const [start, end] = selectedRange().map((time) => new Date(time));
  const options = { day: 'numeric', month };
  if (Number(start) === Number(end)) return formatDate(start, options);
  if (start.getMonth() === end.getMonth()) return `${start.getDate()}–${formatDate(end, options)}`;
  return `${formatDate(start, options)} – ${formatDate(end, options)}`;
};
