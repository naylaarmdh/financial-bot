// The "Us" page: living money, bills, budgets, spending, goals and debts side by side.
import { $, foldAfter, muted, progressBar } from '../dom.js';
import { decimal, escapeHtml, goalPercent, money } from '../format.js';
import { data, displayName, spending, state, sum, transactionsInMonth } from '../state.js';
import { noPayments, paymentRow, upcomingPayments } from './bills.js';

const PERSON_COLORS = ['var(--blue)', 'var(--orange)'];

export const renderShared = () => {
  if (state.person) return;
  // Living money and bills are about today, so they are hidden for past months.
  $('shared-living').hidden = $('shared-bills').hidden = Boolean(state.monthOffset);
  $('shared-goals').hidden = !data.goals.length;

  const monthSpending = spending(transactionsInMonth(state.monthOffset));
  const spentBy = (person, category) =>
    sum(monthSpending.filter((item) => item.person === person && (!category || item.category === category)));

  renderLivingMoney();
  renderBills();
  renderBudgets(spentBy);
  renderComparison(monthSpending, spentBy);
  renderGoals();
  renderDebts();
};

const renderLivingMoney = () => {
  $('shared-living-people').innerHTML = data.people
    .map((person) => {
      const pockets = data.pockets.find((item) => item.person === person);
      let amount = 'Not set up';
      let note = 'Type pockets in the bot';
      if (pockets?.week) {
        amount = money(pockets.week.left);
        note = `this week, ${money(pockets.left)} left this month`;
      } else if (pockets) {
        amount = money(pockets.left);
        note = `of ${money(pockets.allowance)}, day ${pockets.day}`;
      }
      return `<div><span>${escapeHtml(displayName(person))}</span><strong>${amount}</strong><p>${note}</p></div>`;
    })
    .join('');
};

const renderBills = () => {
  const payments = upcomingPayments();
  $('shared-bills-title').textContent = payments.length ? 'Next bills' : 'No bills';
  $('shared-bills-list').innerHTML =
    foldAfter(
      payments.map((payment) => paymentRow(payment, { showPerson: true })),
      3,
      'more',
    ) || noPayments();
};

const renderBudgets = (spentBy) => {
  const budgets = data.sharedBudgets
    .map((budget) => {
      const spent = sum(data.people, (person) => spentBy(person, budget.category));
      return { ...budget, spent, used: spent / budget.amount };
    })
    .sort((a, b) => b.used - a.used);

  $('shared-budgets-list').innerHTML =
    budgets
      .map(({ category, amount, spent, used }) => {
        const isHigh = used >= 0.8;
        const status = used > 1 ? '🚨 Over' : isHigh ? '⚠️ Almost used up' : 'On track';
        const perPerson = data.people
          .map((person) => `${escapeHtml(displayName(person))} ${money(spentBy(person, category))}`)
          .join(', ');
        return `<div>
      <div class="row"><b>${escapeHtml(category)}</b><span class="status ${isHigh ? 'warn' : 'ok'}">${status}</span></div>
      ${progressBar(used * 100, { warn: isHigh })}
      <small>${money(Math.abs(amount - spent))} ${used > 1 ? 'over' : 'left of'} ${money(amount)}</small>
      <small>${perPerson}</small>
    </div>`;
      })
      .join('') || muted('No shared budgets yet. Type "shared budget food 2jt" in the bot to make one.');
};

const renderComparison = (monthSpending, spentBy) => {
  $('shared-spending-legend').innerHTML = data.people
    .map(
      (person, i) =>
        `<span><i style="background:${PERSON_COLORS[i]}"></i>${escapeHtml(displayName(person))} <b>${money(spentBy(person))}</b></span>`,
    )
    .join('');

  const rows = [...new Set(monthSpending.map((item) => item.category))]
    .map((category) => ({ category, amounts: data.people.map((person) => spentBy(person, category)) }))
    .sort((a, b) => Math.max(...b.amounts) - Math.max(...a.amounts));
  const largest = Math.max(1, ...rows.flatMap((row) => row.amounts));

  const items = rows.map(({ category, amounts }) => {
    const bars = amounts
      .map(
        (amount, i) => `<span class="row" aria-label="${escapeHtml(displayName(data.people[i]))} ${money(amount)}">
      <span class="bar"><i style="width:${(amount / largest) * 100}%;background:${PERSON_COLORS[i]}"></i></span>
      <span class="amount">${money(amount)}</span>
    </span>`,
      )
      .join('');
    return `<li><button data-category="${escapeHtml(category)}"><b>${escapeHtml(category)}</b>${bars}</button></li>`;
  });
  const rest = items.slice(5);
  $('shared-spending-list').innerHTML =
    items.slice(0, 5).join('') +
      (rest.length
        ? `<li><details><summary>${rest.length} more categor${rest.length === 1 ? 'y' : 'ies'}</summary><ul>${rest.join('')}</ul></details></li>`
        : '') || '<li class="muted">No spending yet.</li>';
};

const renderGoals = () => {
  $('shared-goals-list').innerHTML = data.goals
    .map((goal) => {
      const percent = goalPercent(goal);
      const left = goal.target - goal.saved;
      return `<div>
      <div class="row"><b>${escapeHtml(goal.name)}</b><b>${decimal(percent)}%</b></div>
      ${progressBar(percent)}
      <small>${left > 0 ? `${money(left)} to go of ${money(goal.target)}` : 'Reached 🎉'}</small>
      <small>${goal.people.map((item) => `${escapeHtml(displayName(item.person))} ${money(item.amount)}`).join(', ')}</small>
    </div>`;
    })
    .join('');
};

const renderDebts = () => {
  $('shared-debts-list').innerHTML =
    data.partnerDebts
      .filter((debt) => debt.balance > 0)
      .map(
        (debt) => `<div class="row">
    <span><b>${escapeHtml(displayName(debt.name))}</b><small>owes ${escapeHtml(displayName(debt.person))}</small></span>
    <b>${money(debt.balance)}</b>
  </div>`,
      )
      .join('') || muted('Nothing, you’re even.');
};
