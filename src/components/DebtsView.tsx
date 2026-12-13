import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  HandCoins,
  History,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { CustomerDebt, SupplierDebt } from '../types';
import { formatDate, formatDateTime, formatIQD, toLocalDateInput } from '../utils/format';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Modal } from './ui/Modal';

interface DebtsViewProps {
  mode: 'customer' | 'supplier';
}

type UnifiedDebt = (CustomerDebt | SupplierDebt) & {
  partyName: string;
  invoiceRef?: string;
};

interface DebtFormState {
  partyName: string;
  phone: string;
  invoiceRef: string;
  description: string;
  totalAmount: string;
  paidAmount: string;
  dueDate: string;
}

export const DebtsView: React.FC<DebtsViewProps> = ({ mode }) => {
  const {
    state,
    lang,
    t,
    addCustomerDebt,
    updateCustomerDebt,
    recordCustomerPayment,
    deleteCustomerDebt,
    addSupplierDebt,
    updateSupplierDebt,
    recordSupplierPayment,
    deleteSupplierDebt,
  } = useShop();

  const isCustomer = mode === 'customer';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paid'>('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<UnifiedDebt | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<UnifiedDebt | null>(null);
  const [historyTarget, setHistoryTarget] = useState<UnifiedDebt | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedDebt | null>(null);

  const [form, setForm] = useState<DebtFormState>({
    partyName: '',
    phone: '',
    invoiceRef: '',
    description: '',
    totalAmount: '',
    paidAmount: '0',
    dueDate: toLocalDateInput(),
  });
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof DebtFormState, string>>>({});

  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const records: UnifiedDebt[] = useMemo(() => {
    if (isCustomer) {
      return state.customerDebts.map((d) => ({
        ...d,
        partyName: d.customerName,
      }));
    }
    return state.supplierDebts.map((d) => ({
      ...d,
      partyName: d.supplierName,
      invoiceRef: d.invoiceRef,
    }));
  }, [isCustomer, state.customerDebts, state.supplierDebts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((d) => {
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      if (statusFilter === 'active' && remaining <= 0) return false;
      if (statusFilter === 'paid' && remaining > 0) return false;
      if (!q) return true;
      return (
        d.partyName.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        (d.invoiceRef && d.invoiceRef.toLowerCase().includes(q))
      );
    });
  }, [records, search, statusFilter]);

  const totals = useMemo(() => {
    let remainingTotal = 0;
    let paidTotal = 0;
    let activeCount = 0;
    for (const r of records) {
      const rem = Math.max(0, r.totalAmount - r.paidAmount);
      remainingTotal += rem;
      paidTotal += r.paidAmount;
      if (rem > 0) activeCount += 1;
    }
    return { remainingTotal, paidTotal, activeCount };
  }, [records]);

  const openAdd = () => {
    const due = new Date();
    due.setDate(due.getDate() + 14);
    setEditingDebt(null);
    setForm({
      partyName: '',
      phone: '',
      invoiceRef: isCustomer ? '' : `SUP-${Math.floor(1000 + Math.random() * 8999)}`,
      description: '',
      totalAmount: '',
      paidAmount: '0',
      dueDate: toLocalDateInput(due),
    });
    setFormErrors({});
    setFormModalOpen(true);
  };

  const openEdit = (debt: UnifiedDebt) => {
    setEditingDebt(debt);
    setForm({
      partyName: debt.partyName,
      phone: debt.phone,
      invoiceRef: debt.invoiceRef || '',
      description: debt.description,
      totalAmount: String(debt.totalAmount),
      paidAmount: String(debt.paidAmount),
      dueDate: debt.dueDate,
    });
    setFormErrors({});
    setFormModalOpen(true);
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Partial<Record<keyof DebtFormState, string>> = {};
    const total = Number(form.totalAmount);
    const paid = Number(form.paidAmount || 0);

    if (!form.partyName.trim()) errs.partyName = t.validation.required;
    if (!form.description.trim()) errs.description = t.validation.required;
    if (form.totalAmount === '' || Number.isNaN(total) || total <= 0) {
      errs.totalAmount = t.validation.positiveNumber;
    }
    if (!editingDebt && (Number.isNaN(paid) || paid < 0)) {
      errs.paidAmount = t.validation.nonNegative;
    }
    if (!editingDebt && paid > total) {
      errs.paidAmount = t.validation.paidExceedsTotal;
    }
    if (!form.dueDate) errs.dueDate = t.validation.required;

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (isCustomer) {
      if (editingDebt) {
        updateCustomerDebt(editingDebt.id, {
          customerName: form.partyName.trim(),
          phone: form.phone.trim(),
          description: form.description.trim(),
          totalAmount: total,
          dueDate: form.dueDate,
        });
      } else {
        addCustomerDebt({
          customerName: form.partyName.trim(),
          phone: form.phone.trim(),
          description: form.description.trim(),
          totalAmount: total,
          paidAmount: paid,
          dueDate: form.dueDate,
        });
      }
    } else {
      if (editingDebt) {
        updateSupplierDebt(editingDebt.id, {
          supplierName: form.partyName.trim(),
          phone: form.phone.trim(),
          invoiceRef: form.invoiceRef.trim(),
          description: form.description.trim(),
          totalAmount: total,
          dueDate: form.dueDate,
        });
      } else {
        addSupplierDebt({
          supplierName: form.partyName.trim(),
          phone: form.phone.trim(),
          invoiceRef: form.invoiceRef.trim(),
          description: form.description.trim(),
          totalAmount: total,
          paidAmount: paid,
          dueDate: form.dueDate,
        });
      }
    }

    setFormModalOpen(false);
  };

  const openPaymentModal = (debt: UnifiedDebt) => {
    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    setPaymentTarget(debt);
    setPaymentAmount(String(remaining));
    setPaymentNote('');
    setPaymentError(null);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const remaining = Math.max(0, paymentTarget.totalAmount - paymentTarget.paidAmount);
    const amt = Number(paymentAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      setPaymentError(t.validation.positiveNumber);
      return;
    }
    if (amt > remaining) {
      setPaymentError(t.validation.paymentExceedsBalance);
      return;
    }
    if (isCustomer) {
      recordCustomerPayment(paymentTarget.id, amt, paymentNote);
    } else {
      recordSupplierPayment(paymentTarget.id, amt, paymentNote);
    }
    setPaymentTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isCustomer ? t.debts.customerTitle : t.debts.supplierTitle}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isCustomer ? t.debts.customerSubtitle : t.debts.supplierSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isCustomer ? t.debts.addCustomerDebt : t.debts.addSupplierDebt}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isCustomer ? t.debts.totalOwedToUs : t.debts.totalWeOwe}
          </span>
          <div
            className={`mt-1.5 text-xl font-bold font-mono-num ${
              isCustomer
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatIQD(totals.remainingTotal, lang)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isCustomer ? t.debts.totalCollected : t.debts.totalPaidToSuppliers}
          </span>
          <div className="mt-1.5 text-xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatIQD(totals.paidTotal, lang)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.debts.activeAccounts}</span>
          <div className="mt-1.5 text-xl font-bold font-mono-num text-slate-900 dark:text-white">
            {totals.activeCount}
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

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
          {(
            [
              { id: 'all', label: t.debts.filterAll },
              { id: 'active', label: t.debts.filterActive },
              { id: 'paid', label: t.debts.filterPaid },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Debts List */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          {isCustomer ? (
            <HandCoins className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          ) : (
            <Truck className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          )}
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.debts.emptyTitle}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t.debts.emptySubtitle}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((debt) => {
            const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
            const isPaid = remaining === 0;
            const isPartial = !isPaid && debt.paidAmount > 0;
            const pct =
              debt.totalAmount > 0
                ? Math.min(100, Math.round((debt.paidAmount / debt.totalAmount) * 100))
                : 100;

            return (
              <div
                key={debt.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-white truncate">
                        {debt.partyName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {debt.phone && <span className="font-mono-num">{debt.phone} · </span>}
                        {debt.invoiceRef && (
                          <span className="font-mono-num">{debt.invoiceRef} · </span>
                        )}
                        {t.debts.dueDate}: <span className="font-mono-num">{formatDate(debt.dueDate, lang)}</span>
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                        isPaid
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isPartial
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isPaid ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {isPaid
                        ? t.debts.statusPaid
                        : isPartial
                        ? t.debts.statusPartial
                        : t.debts.statusUnpaid}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {debt.description}
                  </p>

                  {/* Progress & Amounts */}
                  <div className="space-y-1.5">
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isPaid ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <span className="block text-slate-500 dark:text-slate-400">
                          {t.debts.totalAmount}
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                          {formatIQD(debt.totalAmount, lang)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500 dark:text-slate-400">
                          {t.debts.paidAmount}
                        </span>
                        <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatIQD(debt.paidAmount, lang)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500 dark:text-slate-400">
                          {t.debts.remaining}
                        </span>
                        <span
                          className={`font-mono-num font-bold ${
                            isPaid
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatIQD(remaining, lang)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setHistoryTarget(debt)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>
                        {t.debts.paymentHistory} ({debt.payments.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(debt)}
                      aria-label={t.actions.edit}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(debt)}
                      aria-label={t.actions.delete}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {!isPaid && (
                    <button
                      type="button"
                      onClick={() => openPaymentModal(debt)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap"
                    >
                      {t.actions.recordPayment}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Debt Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={
          editingDebt
            ? isCustomer
              ? t.debts.editCustomerDebt
              : t.debts.editSupplierDebt
            : isCustomer
            ? t.debts.addCustomerDebt
            : t.debts.addSupplierDebt
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveDebt} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {isCustomer ? t.debts.customerName : t.debts.supplierName}
            </label>
            <input
              type="text"
              value={form.partyName}
              onChange={(e) => setForm({ ...form, partyName: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {formErrors.partyName && (
              <p className="text-xs text-rose-600 mt-1">{formErrors.partyName}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.debts.phone}
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0770..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            {!isCustomer ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.debts.invoiceRef}
                </label>
                <input
                  type="text"
                  value={form.invoiceRef}
                  onChange={(e) => setForm({ ...form, invoiceRef: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.debts.dueDate}
                </label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            )}
          </div>

          {!isCustomer && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.debts.dueDate}
              </label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {t.debts.description}
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {formErrors.description && (
              <p className="text-xs text-rose-600 mt-1">{formErrors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.debts.totalAmount}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={form.totalAmount}
                onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {formErrors.totalAmount && (
                <p className="text-xs text-rose-600 mt-1">{formErrors.totalAmount}</p>
              )}
            </div>

            {!editingDebt && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.debts.paidAmount}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={form.paidAmount}
                  onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {formErrors.paidAmount && (
                  <p className="text-xs text-rose-600 mt-1">{formErrors.paidAmount}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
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

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={paymentTarget ? `${t.actions.recordPayment} — ${paymentTarget.partyName}` : ''}
        maxWidthClass="max-w-md"
      >
        {paymentTarget && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex justify-between items-center text-sm">
              <span className="text-slate-600 dark:text-slate-400">{t.debts.remaining}</span>
              <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                {formatIQD(Math.max(0, paymentTarget.totalAmount - paymentTarget.paidAmount), lang)}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.debts.paymentAmount}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setPaymentAmount(
                      String(Math.max(0, paymentTarget.totalAmount - paymentTarget.paidAmount))
                    )
                  }
                  className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  {t.actions.payFull}
                </button>
              </div>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={paymentAmount}
                onChange={(e) => {
                  setPaymentAmount(e.target.value);
                  setPaymentError(null);
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {paymentError && <p className="text-xs text-rose-600 mt-1">{paymentError}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.debts.paymentNote}
              </label>
              <input
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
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
        )}
      </Modal>

      {/* Payment History Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={historyTarget ? `${t.debts.paymentHistory} — ${historyTarget.partyName}` : ''}
        maxWidthClass="max-w-md"
      >
        {historyTarget && (
          <div className="space-y-3">
            {historyTarget.payments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
                {t.debts.noPayments}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {historyTarget.payments.map((pay) => (
                  <div key={pay.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        {formatDateTime(pay.date, lang)}
                      </div>
                      {pay.note && (
                        <div className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                          {pay.note}
                        </div>
                      )}
                    </div>
                    <div className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {formatIQD(pay.amount, lang)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (isCustomer) deleteCustomerDebt(deleteTarget.id);
          else deleteSupplierDebt(deleteTarget.id);
        }}
        title={t.actions.delete}
        message={`${t.debts.deleteConfirm}${deleteTarget ? ` (${deleteTarget.partyName})` : ''}`}
      />
    </div>
  );
};
