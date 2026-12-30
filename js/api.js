// Loads the dashboard data. The server checks Telegram's signature and only answers registered users.
// Its field names are Indonesian, so they are translated here and nowhere else.

const ENDPOINT = 'https://aqmzhtsymvraxbccwmbf.supabase.co/functions/v1/dashboard';

const ERRORS = {
  'Buka lagi lewat tombol Dashboard di bot.': 'Open it again from the Dashboard button in the bot.',
  'Akun Telegram ini belum terdaftar.': 'This Telegram account isn’t registered.',
};
const CATEGORIES = {
  'Makan & Minum': 'Food & Drinks',
  Transportasi: 'Transport',
  Tagihan: 'Bills',
  Belanja: 'Shopping',
  Kesehatan: 'Health',
  Hiburan: 'Entertainment',
  Lainnya: 'Other',
  Pemasukan: 'Income',
};
// Names the bot fills in when an entry has none.
const DEFAULT_NAMES = { Pembayaran: 'Payment', 'Uang masuk': 'Money in', Pemasukan: 'Income', Pengeluaran: 'Expense' };

const translate = (map, value) => (Object.hasOwn(map, value ?? '') ? map[value] : value);
const numberOrNull = (value) => (value == null ? null : Number(value));

/** The signed launch data Telegram adds to the address, or null outside Telegram. */
export const telegramInitData = () => new URLSearchParams(location.hash.slice(1)).get('tgWebAppData');

export const fetchDashboard = async (initData) => {
  const response = await fetch(ENDPOINT, { method: 'POST', body: initData });
  const body = await response.json();
  if (!response.ok) {
    const error = new Error('Request refused');
    error.userMessage = ERRORS[body.pesan] ?? 'Couldn’t load your data. Try again in a moment.';
    throw error;
  }
  return normalize(body);
};

export const normalize = (raw) => ({
  people: raw.orang,
  labels: raw.nama,
  transactions: raw.transaksi.map((t) => ({
    date: new Date(t.tgl),
    person: t.orang,
    account: t.rekening,
    type: t.jenis === 'masuk' ? 'in' : 'out',
    name: translate(DEFAULT_NAMES, t.nama),
    category: translate(CATEGORIES, t.kategori),
    amount: Number(t.jumlah),
  })),
  accounts: raw.rekening.map((r) => ({
    name: r.nama,
    person: r.orang,
    balance: Number(r.saldo),
    invested: numberOrNull(r.modal),
    isInvestment: r.jenis === 'investasi',
  })),
  sharedBudgets: Object.entries(raw.budget ?? {}).map(([category, amount]) => ({
    category: translate(CATEGORIES, category),
    amount: Number(amount),
  })),
  personalBudgets: (raw.budgetOrang ?? []).map((b) => ({
    person: b.orang,
    category: translate(CATEGORIES, b.kategori),
    amount: Number(b.budget),
  })),
  bills: (raw.tagihan ?? []).map((b) => ({
    person: b.orang, // null for a shared bill
    name: b.nama,
    amount: numberOrNull(b.jumlah), // null when it varies
    due: b.tempo,
    yearly: Boolean(b.tahunan),
  })),
  debts: (raw.utang ?? []).map(normalizeDebt),
  partnerDebts: (raw.utangPasangan ?? []).map(normalizeDebt),
  goals: (raw.target ?? []).map((g) => ({
    name: g.nama,
    target: Number(g.target),
    saved: Number(g.terkumpul),
    people: g.orang.map((o) => ({ person: o.orang, amount: Number(o.jumlah) })),
  })),
  gold: raw.emas.map((g) => ({ person: g.orang, grams: Number(g.gram), place: g.tempat })),
  goldPrice: Number(raw.hargaEmas),
  pockets: (raw.kantong ?? []).map(normalizePockets),
});

// A positive balance means they owe this person, a negative one means this person owes them.
const normalizeDebt = (debt) => ({
  person: debt.orang,
  name: debt.nama,
  balance: Number(debt.sisa),
  reminder: debt.pengingat && {
    once: debt.pengingat.sekali,
    number: debt.pengingat.ke,
    count: debt.pengingat.kali,
    amount: Number(debt.pengingat.jumlah),
    due: debt.pengingat.tempo,
  },
});

const normalizePockets = (k) => {
  const move = (m) => m && { amount: Number(m.jumlah), from: m.dari, to: m.ke };
  return {
    person: k.orang,
    rhythm: { minggu: 'week', bulan: 'month' }[k.irama] ?? 'varies',
    day: k.hari,
    allowance: Number(k.jatah),
    left: Number(k.sisa),
    week: k.minggu && { number: k.minggu.ke, allowance: Number(k.minggu.jatah), left: Number(k.minggu.sisa) },
    move: move(k.pindah),
    send: move(k.kirim),
    livingAccounts: k.hidup.map((a) => ({ name: a.nama, balance: Number(a.saldo) })),
    savingsAccount: k.simpan.nama,
    savings: Number(k.saving),
    newSavings: Number(k.baru),
    billsPerIncome: Number(k.tiap),
    billsSaved: Number(k.terkumpul),
    billsShort: Number(k.kurang),
    monthlyBills: k.bulanan.map((b) => ({
      name: b.nama,
      amount: Number(b.jumlah),
      times: b.kali,
      timesPaid: b.dibayar,
      paid: Boolean(b.lunas),
    })),
  };
};
