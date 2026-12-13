import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  PackagePlus,
  Search,
  XCircle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { Product } from '../types';
import { formatDateTime, formatIQD } from '../utils/format';
import { Modal } from './ui/Modal';

export const InventoryView: React.FC = () => {
  const { state, lang, t, adjustStock } = useShop();

  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'healthy'>('all');
  const [search, setSearch] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [mode, setMode] = useState<'add' | 'subtract' | 'set'>('add');
  const [amount, setAmount] = useState('10');
  const [minStock, setMinStock] = useState('5');
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    let healthy = 0;
    for (const p of state.products) {
      if (p.quantity === 0) out += 1;
      else if (p.quantity <= p.minStock) low += 1;
      else healthy += 1;
    }
    return { all: state.products.length, low, out, healthy };
  }, [state.products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products
      .filter((p) => {
        if (filter === 'out' && p.quantity !== 0) return false;
        if (filter === 'low' && (p.quantity === 0 || p.quantity > p.minStock)) return false;
        if (filter === 'healthy' && p.quantity <= p.minStock) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.quantity - b.quantity);
  }, [state.products, filter, search]);

  const openAdjust = (product: Product) => {
    setAdjustTarget(product);
    setMode('add');
    setAmount('10');
    setMinStock(String(product.minStock));
    setError(null);
  };

  const previewNewQuantity = useMemo(() => {
    if (!adjustTarget) return 0;
    const val = Math.max(0, Math.round(Number(amount) || 0));
    if (mode === 'add') return adjustTarget.quantity + val;
    if (mode === 'subtract') return Math.max(0, adjustTarget.quantity - val);
    return val;
  }, [adjustTarget, mode, amount]);

  const handleApplyAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const val = Number(amount);
    const minVal = Number(minStock);
    if (Number.isNaN(val) || val < 0) {
      setError(t.validation.nonNegative);
      return;
    }
    if (Number.isNaN(minVal) || minVal < 0) {
      setError(t.validation.nonNegative);
      return;
    }
    adjustStock(adjustTarget.id, previewNewQuantity, minVal);
    setAdjustTarget(null);
  };

  const alertTotal = counts.low + counts.out;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t.inventory.title}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {t.inventory.subtitle}
        </p>
      </div>

      {/* Low Stock Alert Strip */}
      {alertTotal > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
              <span className="font-mono-num font-bold">{alertTotal}</span>{' '}
              {t.inventory.lowStockBanner}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFilter(counts.out > 0 ? 'out' : 'low')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium self-start sm:self-auto whitespace-nowrap"
          >
            {counts.out > 0 ? t.inventory.outOfStockOnly : t.inventory.lowStockOnly}
          </button>
        </div>
      )}

      {/* Search + Segmented Status Filter */}
      <div className="flex flex-col lg:flex-row gap-3">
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

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
          {(
            [
              { id: 'all', label: `${t.inventory.allItems} (${counts.all})` },
              { id: 'low', label: `${t.inventory.lowStockOnly} (${counts.low})` },
              { id: 'out', label: `${t.inventory.outOfStockOnly} (${counts.out})` },
              { id: 'healthy', label: `${t.inventory.healthyOnly} (${counts.healthy})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory List */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <Boxes className="w-9 h-9 mx-auto text-slate-400 mb-2" />
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.products.emptyTitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isOut = item.quantity === 0;
            const isLow = item.quantity > 0 && item.quantity <= item.minStock;
            const ratio =
              item.minStock > 0
                ? Math.min(100, Math.round((item.quantity / (item.minStock * 3)) * 100))
                : item.quantity > 0
                ? 100
                : 0;

            return (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.category} · <span className="font-mono-num">{item.sku}</span>
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                        isOut
                          ? 'text-rose-600 dark:text-rose-400'
                          : isLow
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isOut ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : isLow ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      {isOut
                        ? t.inventory.outBadge
                        : isLow
                        ? t.inventory.lowBadge
                        : t.inventory.healthyBadge}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1.5">
                      <span className="text-slate-500 dark:text-slate-400">
                        {t.inventory.currentQty}:{' '}
                        <strong className="font-mono-num text-sm text-slate-900 dark:text-white">
                          {item.quantity} {item.unit}
                        </strong>
                      </span>
                      <span className="font-mono-num text-slate-500 dark:text-slate-400">
                        {t.inventory.minThreshold}: {item.minStock}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOut
                            ? 'bg-rose-500'
                            : isLow
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-num block font-medium text-slate-800 dark:text-slate-200">
                      {formatIQD(item.costPrice * item.quantity, lang)}
                    </span>
                    <span className="text-[11px]">{formatDateTime(item.updatedAt, lang)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openAdjust(item)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600 text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <PackagePlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.inventory.adjustStock}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={adjustTarget ? `${t.inventory.adjustStock} — ${adjustTarget.name}` : ''}
        maxWidthClass="max-w-md"
      >
        {adjustTarget && (
          <form onSubmit={handleApplyAdjust} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex justify-between items-center text-sm">
              <span className="text-slate-600 dark:text-slate-400">{t.inventory.currentQty}</span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {adjustTarget.quantity} {adjustTarget.unit}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.inventory.adjustmentType}
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(
                  [
                    { id: 'add', label: t.inventory.addStock },
                    { id: 'subtract', label: t.inventory.subtractStock },
                    { id: 'set', label: t.inventory.setExact },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      mode === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.inventory.amount}
                </label>
                <input
                  type="number"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.inventory.newMinStock}
                </label>
                <input
                  type="number"
                  min="0"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex justify-between items-center text-sm">
              <span className="text-emerald-800 dark:text-emerald-300 font-medium">
                {t.products.quantity}
              </span>
              <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                {previewNewQuantity} {adjustTarget.unit}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
              >
                {t.inventory.applyUpdate}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
