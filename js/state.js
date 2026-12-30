// Everything the views read: the loaded data, plus what the visitor has selected.

export const NOT_JOINED = '(not joined yet)';
const PERSON_KEY = 'person';

export const data = {};

export const state = {
  monthOffset: 0, // 0 is this month, -1 the month before, down to -5
  person: null, // null shows the shared "Us" page
  category: '',
  account: '', // "name|person"
  rangeStart: 0, // midnight timestamps
  rangeEnd: 0,
  search: '',
  limit: 8,
  amountsHidden: false,
};

export const setData = (loaded) => {
  Object.assign(data, loaded);
  const last = readStorage(PERSON_KEY);
  state.person = data.people.includes(last) ? last : null;
};

export const selectPerson = (person) => {
  state.person = person;
  state.account = '';
  writeStorage(PERSON_KEY, person ?? '');
};

// ---------- People ----------
// Both tabs are always shown, even before the second person has joined.
export const people = () => [data.people[0] ?? NOT_JOINED, data.people[1] ?? NOT_JOINED];
export const labels = () => [0, 1].map((i) => data.labels?.[i] ?? data.people[i] ?? 'Partner');
export const displayName = (person) => labels()[people().indexOf(person)] ?? person;
export const isSelected = (item) => !state.person || item.person === state.person;

// ---------- Dates ----------
export const now = new Date();
export const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const monthStart = (offset) => new Date(now.getFullYear(), now.getMonth() + offset, 1);
export const daysInMonth = (offset) => new Date(now.getFullYear(), now.getMonth() + offset + 1, 0).getDate();
export const daysUntil = (date) => Math.round((date - startOfDay(now)) / 864e5);

// ---------- Transactions ----------
export const sum = (items, value = (item) => item.amount) => items.reduce((total, item) => total + value(item), 0);
export const spending = (items) => items.filter((item) => item.type === 'out');
export const income = (items) => items.filter((item) => item.type === 'in');

export const transactionsBetween = (start, end) =>
  data.transactions.filter((item) => item.date >= start && item.date < end);
export const transactionsInMonth = (offset) =>
  transactionsBetween(monthStart(offset), monthStart(offset + 1)).filter(isSelected);

/** The selected date range as [start, end], or null. A single day has the same start and end. */
export const selectedRange = () => (state.rangeStart ? [state.rangeStart, state.rangeEnd || state.rangeStart] : null);
export const transactionsInRange = () => {
  const [start, end] = selectedRange();
  const last = new Date(end);
  return transactionsBetween(start, new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1)).filter(
    isSelected,
  );
};

/** Map of category -> total, largest first. */
export const totalsByCategory = (items) => {
  const totals = new Map();
  for (const item of items) totals.set(item.category, (totals.get(item.category) || 0) + item.amount);
  return new Map([...totals].sort((a, b) => b[1] - a[1]));
};

// ---------- Saved preferences ----------
// Storage can be blocked in embedded browsers, so failures are ignored.
export const readStorage = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
export const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not available */
  }
};
