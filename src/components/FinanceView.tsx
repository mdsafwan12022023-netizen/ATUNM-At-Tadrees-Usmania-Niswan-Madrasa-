import React, { useMemo, useState } from 'react';
import { AlertTriangle, PlusCircle, Trash2, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useErp } from '../context/ErpContext';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/curriculumDefaults';
import { FinancialEntry } from '../types/erp';
import { formatCurrency, localizeDateStr } from '../utils/imageAndExport';

export const FinanceView: React.FC = () => {
  const { settings, financialEntries, addFinancialEntry, softDeleteRecord, t, tr, lang, notify } = useErp();

  const [entryType, setEntryType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');

  const validEntries = useMemo(
    () =>
      financialEntries
        .filter((f) => !f.isDeleted)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [financialEntries]
  );

  const summary = useMemo(() => {
    const totalIncome = validEntries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const totalExpense = validEntries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const monthIncome = validEntries
      .filter((e) => e.type === 'income' && e.date.startsWith(monthPrefix))
      .reduce((s, e) => s + e.amount, 0);
    const monthExpense = validEntries
      .filter((e) => e.type === 'expense' && e.date.startsWith(monthPrefix))
      .reduce((s, e) => s + e.amount, 0);
    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      monthIncome,
      monthExpense,
      monthSurplus: monthIncome - monthExpense,
    };
  }, [validEntries]);

  // Strict Expense Voucher Guard: cannot spend if no income or if amount exceeds available balance
  const isExpenseBlocked =
    entryType === 'expense' && (summary.totalIncome <= 0 || summary.balance <= 0 || amount > summary.balance);

  // Ledger with running closing balance
  const ledgerRows = useMemo(() => {
    const chronological = [...validEntries].sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    const withBal = chronological.map((item) => {
      running += item.type === 'income' ? item.amount : -item.amount;
      return { ...item, runningBalance: running };
    });
    return withBal
      .reverse()
      .filter((r) => (filterType === 'all' ? true : r.type === filterType));
  }, [validEntries, filterType]);

  const chartData = useMemo(() => {
    const map = new Map<string, { category: string; amount: number }>();
    validEntries
      .filter((e) => e.type === 'expense')
      .forEach((e) => {
        const catObj = EXPENSE_CATEGORIES.find((c) => c.id === e.category);
        const label = catObj ? tr(catObj.bn, catObj.en) : e.category;
        const prev = map.get(label) || { category: label, amount: 0 };
        prev.amount += e.amount;
        map.set(label, prev);
      });
    return Array.from(map.values());
  }, [validEntries, tr]);

  const handleAddVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) {
      notify('error', tr('সঠিক বিবরণ ও টাকার পরিমাণ দিন।', 'Enter valid title and amount.'));
      return;
    }
    if (entryType === 'expense') {
      if (summary.totalIncome <= 0 || summary.balance <= 0) {
        notify(
          'error',
          tr(
            'মাদরাসার ফান্ডে পর্যাপ্ত আয়/ব্যালেন্স নেই! ব্যয় ভাউচার তৈরি করা যাবে না।',
            'Insufficient funds! Cannot record an expense when available balance is zero.'
          )
        );
        return;
      }
      if (amount > summary.balance) {
        notify(
          'error',
          tr(
            `ব্যয়ের পরিমাণ বর্তমান ব্যালেন্স (${formatCurrency(summary.balance, lang)})-এর চেয়ে বেশি হতে পারবে না!`,
            `Expense amount cannot exceed current balance (${formatCurrency(summary.balance, lang)})!`
          )
        );
        return;
      }
    }

    const now = new Date().toISOString();
    const id = `fin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const entry: FinancialEntry = {
      id,
      type: entryType,
      category,
      title: title.trim(),
      description: description.trim(),
      amount,
      date,
      voucherNo: `${entryType === 'income' ? 'INC' : 'EXP'}-${Date.now().toString().slice(-5)}`,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };
    await addFinancialEntry(entry);
    setTitle('');
    setDescription('');
    setAmount(0);
    notify('success', tr('ভাউচার সফলভাবে লেজারে সংরক্ষিত হয়েছে।', 'Voucher saved to ledger.'));
  };

  const categories = entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('finance')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'আয়-ব্যয় ভাউচার, ক্যাশবুক লেজার ও মাসিক আর্থিক সারসংক্ষেপ',
            'Complete Income & Expense Vouchers, Running Cashbook Ledger, and Financial Analytics'
          )}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{t('totalIncome')}</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold tabular-nums text-emerald-600 mt-1">
            {formatCurrency(summary.totalIncome, lang)}
          </p>
        </div>
        <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{t('totalExpense')}</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl font-bold tabular-nums text-rose-600 mt-1">
            {formatCurrency(summary.totalExpense, lang)}
          </p>
        </div>
        <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{t('currentBalance')}</span>
            <Wallet className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-xl font-bold tabular-nums text-teal-700 dark:text-teal-400 mt-1">
            {formatCurrency(summary.balance, lang)}
          </p>
        </div>
        <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{tr('চলতি মাসের উদ্বৃত্ত', 'Monthly Surplus')}</span>
          </div>
          <p className="text-xl font-bold tabular-nums mt-1">{formatCurrency(summary.monthSurplus, lang)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Income/Expense Voucher */}
        <form
          onSubmit={handleAddVoucher}
          className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-base">
              {tr('নতুন আয়/ব্যয় ভাউচার', 'New Income / Expense Voucher')}
            </h2>
            {entryType === 'expense' && (
              <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                {tr('ব্যয়যোগ্য:', 'Available:')} {formatCurrency(Math.max(0, summary.balance), lang)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setEntryType('income');
                setCategory(INCOME_CATEGORIES[3].id);
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                entryType === 'income' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr('আয় ভাউচার (+)', 'Income (+)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType('expense');
                setCategory(EXPENSE_CATEGORIES[0].id);
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                entryType === 'expense' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr('ব্যয় ভাউচার (-)', 'Expense (-)')}
            </button>
          </div>

          {entryType === 'expense' && (summary.balance <= 0 || amount > summary.balance) && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {summary.balance <= 0
                  ? tr(
                      'মাদরাসার ফান্ডে বর্তমানে কোনো ব্যালেন্স নেই! আগে আয় বা ফি যুক্ত করুন।',
                      'No available balance in the fund! Record income or fee collection before creating an expense.'
                    )
                  : tr(
                      `ব্যয়কৃত টাকা (${formatCurrency(amount, lang)}) বর্তমান ব্যালেন্সের (${formatCurrency(summary.balance, lang)}) চেয়ে বেশি হতে পারবে না।`,
                      `Requested amount (${formatCurrency(amount, lang)}) exceeds available balance (${formatCurrency(summary.balance, lang)}).`
                    )}
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('খাত নির্বাচন', 'Category')}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {tr(c.bn, c.en)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('শিরোনাম / বিবরণ *', 'Title / Description *')}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                entryType === 'expense'
                  ? tr('যেমন: শিক্ষকদের মাসিক বেতন', 'e.g. Monthly Teachers Salary')
                  : tr('যেমন: মাদরাসা অনুদান', 'e.g. Institutional Donation')
              }
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                {t('amountLabel')} ({tr('৳', 'BDT')}) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                className={`w-full px-3 py-2 text-sm rounded-xl border bg-white dark:bg-slate-900 tabular-nums ${
                  isExpenseBlocked ? 'border-rose-500 text-rose-600' : 'border-slate-200 dark:border-slate-700'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('dateLabel')}</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{tr('বিস্তারিত নোট', 'Notes')}</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr('ঐচ্ছিক অতিরিক্ত তথ্য', 'Optional note')}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={isExpenseBlocked}
            className="erp-hover-btn w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            {tr('লেজারে যুক্ত করুন', 'Record Voucher')}
          </button>
        </form>

        {/* Expense Breakdown Chart */}
        <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col">
          <h2 className="font-bold text-base mb-4">
            {tr('খাতভিত্তিক ব্যয় বিশ্লেষণ', 'Expense Breakdown')}
          </h2>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="category" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar
                  dataKey="amount"
                  name={t('totalExpense')}
                  fill={settings.themeConfig?.primaryColor || '#0f766e'}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Cashbook Ledger Table */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 overflow-x-auto">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-bold text-base">
            {tr('ক্যাশবুক ও পূর্ণাঙ্গ লেজার', 'Cashbook & Running Ledger')}
          </h2>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as typeof filterType)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="all">{tr('সকল লেনদেন', 'All Transactions')}</option>
            <option value="income">{tr('শুধু আয়', 'Income Only')}</option>
            <option value="expense">{tr('শুধু ব্যয়', 'Expense Only')}</option>
          </select>
        </div>

        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <th className="py-2 pr-3">{t('dateLabel')}</th>
              <th className="py-2 pr-3">{tr('ভাউচার নং', 'Voucher')}</th>
              <th className="py-2 pr-3">{tr('বিবরণ', 'Description')}</th>
              <th className="py-2 pr-3 text-right">{tr('আয় (+)', 'Income (+)')}</th>
              <th className="py-2 pr-3 text-right">{tr('ব্যয় (-)', 'Expense (-)')}</th>
              <th className="py-2 pr-3 text-right">{tr('ব্যালেন্স', 'Balance')}</th>
              <th className="py-2 text-right">{t('actionsLabel')}</th>
            </tr>
          </thead>
          <tbody>
            {ledgerRows.map((row) => (
              <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                <td className="py-2.5 pr-3 tabular-nums">{localizeDateStr(row.date, lang)}</td>
                <td className="py-2.5 pr-3 text-xs">{row.voucherNo}</td>
                <td className="py-2.5 pr-3">
                  <p className="font-semibold">{row.title}</p>
                  {row.description && <p className="text-[11px] text-slate-500">{row.description}</p>}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums text-emerald-600 font-semibold">
                  {row.type === 'income' ? formatCurrency(row.amount, lang) : '-'}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums text-rose-600 font-semibold">
                  {row.type === 'expense' ? formatCurrency(row.amount, lang) : '-'}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums font-bold">
                  {formatCurrency(row.runningBalance, lang)}
                </td>
                <td className="py-2.5 text-right">
                  <button
                    onClick={() => softDeleteRecord('financialEntries', row.id, row.title)}
                    className="text-rose-600 hover:text-rose-800 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5 inline" />
                  </button>
                </td>
              </tr>
            ))}
            {ledgerRows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  {t('noData')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
