import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { getExpenseCategoryLabel } from '../i18n/translations';
import type { Expense, ExpenseCategory } from '../types';
import { formatDate, formatIQD, toLocalDateInput } from '../utils/format';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Modal } from './ui/Modal';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'rent',
  'utilities',
  'salaries',
  'transport',
  'supplies',
  'maintenance',
  'other',
];

interface ExpenseFormState {
  title: string;
  category: ExpenseCategory;
  amount: string;
  date: string;
  notes: string;
}

export const ExpensesView: React.FC = () => {
  const { state, lang, t, addExpense, updateExpense, deleteExpense } = useShop();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const [form, setForm] = useState<ExpenseFormState>({
    title: '',
    category: 'utilities',
    amount: '',
    date: toLocalDateInput(),
    notes: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ExpenseFormState, string>>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.expenses]
      .filter((e) => {
        const matchCat = categoryFilter === 'all' || e.category === categoryFilter;
        const matchSearch =
          !q ||
          e.title.toLowerCase().includes(q) ||
          (e.notes && e.notes.toLowerCase().includes(q));
        return matchCat && matchSearch;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.expenses, search, categoryFilter]);

  const stats = useMemo(() => {
    const total = filtered.reduce((sum, e) => sum + e.amount, 0);
    const byCat = new Map<ExpenseCategory, number>();
    for (const e of filtered) {
      byCat.set(e.category, (byCat.get(e.category) || 0) + e.amount);
    }
    let topCat: ExpenseCategory | null = null;
    let topVal = 0;
    byCat.forEach((val, cat) => {
      if (val > topVal) {
        topVal = val;
        topCat = cat;
      }
    });
    return { total, count: filtered.length, topCat };
  }, [filtered]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      title: '',
      category: 'utilities',
      amount: '',
      date: toLocalDateInput(),
      notes: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setForm({
      title: exp.title,
      category: exp.category,
      amount: String(exp.amount),
      date: exp.date,
      notes: exp.notes || '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof ExpenseFormState, string>> = {};
    const amt = Number(form.amount);

    if (!form.title.trim()) nextErrors.title = t.validation.required;
    if (form.amount === '' || Number.isNaN(amt) || amt <= 0) {
      nextErrors.amount = t.validation.positiveNumber;
    }
    if (!form.date) nextErrors.date = t.validation.required;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      title: form.title.trim(),
      category: form.category,
      amount: amt,
      date: form.date,
      notes: form.notes.trim() || undefined,
    };

    if (editing) {
      updateExpense(editing.id, payload);
    } else {
      addExpense(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.expenses.title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.expenses.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.actions.addExpense}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.expenses.totalExpenses}</span>
          <div className="mt-1.5 text-xl font-bold font-mono-num text-rose-600 dark:text-rose-400">
            {formatIQD(stats.total, lang)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.expenses.expenseCount}</span>
          <div className="mt-1.5 text-xl font-bold font-mono-num text-slate-900 dark:text-white">
            {stats.count}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.expenses.highestCategory}</span>
          <div className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white truncate">
            {stats.topCat ? getExpenseCategoryLabel(stats.topCat, lang) : '—'}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.actions.search}
            className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
          aria-label={t.expenses.category}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        >
          <option value="all">{t.actions.all}</option>
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {getExpenseCategoryLabel(cat, lang)}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <Receipt className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.expenses.emptyTitle}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">
            {t.expenses.emptySubtitle}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.addExpense}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 text-start font-medium">{t.expenses.expenseTitle}</th>
                  <th className="py-3 px-4 text-start font-medium hidden sm:table-cell">{t.expenses.category}</th>
                  <th className="py-3 px-4 text-start font-medium hidden md:table-cell">{t.expenses.date}</th>
                  <th className="py-3 px-4 text-end font-medium">{t.expenses.amount}</th>
                  <th className="py-3 px-4 text-end font-medium">{t.products.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((exp) => (
                  <tr
                    key={exp.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{exp.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="sm:hidden">
                          {getExpenseCategoryLabel(exp.category, lang)} · {formatDate(exp.date, lang)}
                        </span>
                        {exp.notes && <span className="hidden sm:inline">{exp.notes}</span>}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 hidden sm:table-cell">
                      {getExpenseCategoryLabel(exp.category, lang)}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400 hidden md:table-cell whitespace-nowrap">
                      {formatDate(exp.date, lang)}
                    </td>
                    <td className="py-3 px-4 text-end font-mono-num font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                      {formatIQD(exp.amount, lang)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          aria-label={t.actions.edit}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(exp)}
                          aria-label={t.actions.delete}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.expenses.editTitle : t.expenses.addTitle}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {t.expenses.expenseTitle}
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.expenses.category}
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getExpenseCategoryLabel(cat, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.expenses.date}
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.date && <p className="text-xs text-rose-600 mt-1">{errors.date}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {t.expenses.amount}
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {errors.amount && <p className="text-xs text-rose-600 mt-1">{errors.amount}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {t.expenses.notes}
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
            >
              {t.actions.save}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteExpense(deleteTarget.id);
        }}
        title={t.actions.delete}
        message={`${t.expenses.deleteConfirm}${deleteTarget ? ` (${deleteTarget.title})` : ''}`}
      />
    </div>
  );
};
