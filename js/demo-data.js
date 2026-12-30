// Made-up data for the public demo, in the same shape normalize() in api.js returns.

const GOODS = {
  'Food & Drinks': [
    ['lunch', 18e3, 55e3],
    ['coffee', 15e3, 38e3],
    ['bread', 8e3, 25e3],
    ['dinner', 25e3, 140e3],
  ],
  Transport: [
    ['fuel', 30e3, 100e3],
    ['parking', 2e3, 10e3],
    ['gojek', 12e3, 45e3],
  ],
  Shopping: [
    ['minimarket', 25e3, 160e3],
    ['soap', 15e3, 60e3],
  ],
  Entertainment: [
    ['movie', 50e3, 130e3],
    ['music subscription', 55e3, 55e3],
  ],
  Skincare: [
    ['serum', 70e3, 160e3],
    ['sunscreen', 50e3, 95e3],
  ],
  Health: [['vitamins', 40e3, 120e3]],
};
// Food shows up four times so it is picked more often.
const CATEGORY_WEIGHTS = [
  'Food & Drinks',
  'Food & Drinks',
  'Food & Drinks',
  'Food & Drinks',
  'Transport',
  'Transport',
  'Shopping',
  'Entertainment',
  'Skincare',
  'Health',
];
const WALLETS = [
  ['Daily Bank', 'Alex'],
  ['Daily Bank', 'Alex'],
  ['E-wallet', 'Alex'],
  ['Main Bank', 'Sam'],
  ['Cash', 'Sam'],
];

/** Small seeded generator, so the demo looks the same on every visit. */
const createRandom = (seed) => {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return {
    next,
    amount: (min, max) => Math.round((min + next() * (max - min)) / 500) * 500,
    pick: (items) => items[Math.floor(next() * items.length)],
  };
};

const createTransactions = (today) => {
  const random = createRandom(7);
  const list = [];
  const year = today.getFullYear();

  for (let monthsAgo = 6; monthsAgo >= 0; monthsAgo--) {
    const month = today.getMonth() - monthsAgo;
    const lastDay = monthsAgo ? new Date(year, month + 1, 0).getDate() : today.getDate();
    const add = (day, person, account, type, name, category, amount) => {
      if (day <= lastDay)
        list.push({
          date: new Date(year, month, day, 8 + (list.length % 12)),
          person,
          account,
          type,
          name,
          category,
          amount,
        });
    };
    add(1, 'Sam', 'Main Bank', 'in', 'salary', 'Income', 58e5);
    add(5, 'Alex', 'Savings', 'out', 'internet', 'Bills', 35e4);
    add(5, 'Sam', 'Main Bank', 'out', 'electricity', 'Bills', random.amount(25e4, 38e4));
    add(12, 'Alex', 'Savings', 'out', 'electricity', 'Bills', 1e5);

    for (let day = 1; day <= lastDay; day++) {
      const count = 1 + Math.floor(random.next() * 4);
      for (let i = 0; i < count; i++) {
        const category = random.pick(CATEGORY_WEIGHTS);
        const [name, min, max] = random.pick(GOODS[category]);
        const [account, person] = random.pick(WALLETS);
        const amount = random.amount(min, max);
        // Alex's last days are written by hand below, to match the pockets.
        if (person !== 'Alex' || monthsAgo || day < lastDay - 2)
          add(day, person, account, 'out', name, category, amount);
      }
    }
  }

  const addRecent = (daysAgo, account, type, name, category, amount) => {
    const date = new Date(year, today.getMonth(), today.getDate() - daysAgo, 7 + (list.length % 12));
    list.push({ date, person: 'Alex', account, type, name, category, amount });
  };
  for (let daysAgo = 2; daysAgo < 170; daysAgo += 8)
    addRecent(daysAgo, 'Income Bank', 'in', 'weekly allowance', 'Income', 12e5);
  addRecent(2, 'Daily Bank', 'out', 'lunch', 'Food & Drinks', 35e3);
  addRecent(2, 'Daily Bank', 'out', 'water refill', 'Shopping', 25e3);
  addRecent(1, 'E-wallet', 'out', 'gofood fried chicken', 'Food & Drinks', 45e3);
  addRecent(1, 'Daily Bank', 'out', 'minimarket', 'Shopping', 6e4);
  addRecent(0, 'E-wallet', 'out', 'gofood coffee', 'Food & Drinks', 2e4);

  return list.sort((a, b) => b.date - a.date);
};

export const createDemoData = (today = new Date()) => {
  const inDays = (days) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
  };
  const account = (name, person, balance) => ({ name, person, balance, invested: null, isInvestment: false });
  const investment = (name, person, balance, invested) => ({ name, person, balance, invested, isInvestment: true });

  return {
    people: ['Alex', 'Sam'],
    transactions: createTransactions(today),
    accounts: [
      account('Savings', 'Alex', 21e5),
      account('Daily Bank', 'Alex', 3e5),
      account('E-wallet', 'Alex', 12e4),
      account('Income Bank', 'Alex', 0),
      account('Main Bank', 'Sam', 694e4),
      account('Cash', 'Sam', 21e4),
      investment('Mutual Fund', 'Alex', 42e5, 4e6),
      investment('Stocks', 'Sam', 38e5, 4e6),
    ],
    sharedBudgets: [
      { category: 'Food & Drinks', amount: 25e5 },
      { category: 'Entertainment', amount: 5e5 },
    ],
    personalBudgets: [
      { person: 'Alex', category: 'Skincare', amount: 3e5 },
      { person: 'Alex', category: 'Transport', amount: 7e5 },
      { person: 'Alex', category: 'Shopping', amount: 9e5 },
      { person: 'Sam', category: 'Shopping', amount: 5e5 },
      { person: 'Sam', category: 'Transport', amount: 4e5 },
    ],
    bills: [
      { person: 'Alex', name: 'Insurance', amount: 1e5, due: inDays(3), yearly: false },
      { person: 'Alex', name: 'Internet', amount: 35e4, due: inDays(8), yearly: false },
      { person: 'Sam', name: 'Phone credit', amount: 1e5, due: inDays(-1), yearly: false },
      { person: 'Alex', name: 'Streaming', amount: 5e4, due: inDays(6), yearly: false },
      { person: null, name: 'Electricity', amount: null, due: inDays(9), yearly: false },
    ],
    debts: [
      { person: 'Alex', name: 'Andi', balance: 2e5 },
      { person: 'Sam', name: 'Budi', balance: -15e4 },
      {
        person: 'Sam',
        name: 'Paylater',
        balance: -25e5,
        reminder: { once: false, number: 2, count: 6, amount: 5e5, due: inDays(8) },
      },
    ],
    partnerDebts: [
      { person: 'Alex', name: 'Sam', balance: 5e4 },
      { person: 'Sam', name: 'Alex', balance: -5e4 },
    ],
    goals: [
      {
        name: 'Bali',
        target: 5e6,
        saved: 32e5,
        people: [
          { person: 'Alex', amount: 2e6 },
          { person: 'Sam', amount: 12e5 },
        ],
      },
    ],
    gold: [
      { person: 'Alex', grams: 5 },
      { person: 'Sam', grams: 2.5 },
    ],
    goldPrice: 2155000,
    pockets: [
      {
        person: 'Alex',
        rhythm: 'week',
        day: 3,
        allowance: 7e5,
        left: 42e4,
        livingAccounts: [
          { name: 'Daily Bank', balance: 3e5 },
          { name: 'E-wallet', balance: 12e4 },
        ],
        savingsAccount: 'Savings',
        savings: 19e5,
        newSavings: 3e5,
        billsPerIncome: 15e4,
        billsSaved: 2e5,
        billsShort: 15e4,
        monthlyBills: [
          { name: 'Internet', amount: 35e4, times: 1, timesPaid: 0, paid: false },
          { name: 'Electricity', amount: 1e5, times: 2, timesPaid: 2, paid: true },
        ],
      },
      {
        person: 'Sam',
        rhythm: 'month',
        day: today.getDate(), // the salary comes in on the 1st
        allowance: 15e5,
        left: 21e4,
        livingAccounts: [{ name: 'Cash', balance: 21e4 }],
        savingsAccount: 'Main Bank',
        savings: 684e4,
        newSavings: 0,
        billsPerIncome: 1e5,
        billsSaved: 1e5,
        billsShort: 0,
        monthlyBills: [{ name: 'Phone credit', amount: 1e5, times: 1, timesPaid: 0, paid: false }],
      },
    ],
  };
};
