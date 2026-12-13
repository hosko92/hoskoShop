import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { Product } from '../types';
import { formatIQD, formatNumber } from '../utils/format';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Modal } from './ui/Modal';

interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  costPrice: string;
  sellPrice: string;
  quantity: string;
  minStock: string;
  unit: string;
}

export const ProductsView: React.FC = () => {
  const { state, lang, t, addProduct, updateProduct, deleteProduct } = useShop();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const [form, setForm] = useState<ProductFormState>({
    name: '',
    sku: '',
    category: '',
    costPrice: '',
    sellPrice: '',
    quantity: '',
    minStock: '5',
    unit: t.products.defaultUnit,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ProductFormState, string>>>({});

  const categories = useMemo(() => {
    const set = new Set(state.products.map((p) => p.category).filter(Boolean));
    return Array.from(set);
  }, [state.products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [state.products, search, categoryFilter]);

  const totals = useMemo(() => {
    return state.products.reduce(
      (acc, p) => {
        acc.skus += 1;
        acc.units += p.quantity;
        acc.costValue += p.costPrice * p.quantity;
        acc.retailValue += p.sellPrice * p.quantity;
        return acc;
      },
      { skus: 0, units: 0, costValue: 0, retailValue: 0 }
    );
  }, [state.products]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm({
      name: '',
      sku: `PRD-${Math.floor(100 + Math.random() * 899)}`,
      category: categories[0] || t.products.defaultCategory,
      costPrice: '',
      sellPrice: '',
      quantity: '0',
      minStock: '5',
      unit: t.products.defaultUnit,
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      costPrice: String(product.costPrice),
      sellPrice: String(product.sellPrice),
      quantity: String(product.quantity),
      minStock: String(product.minStock),
      unit: product.unit,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof ProductFormState, string>> = {};

    const cost = Number(form.costPrice);
    const sell = Number(form.sellPrice);
    const qty = Number(form.quantity);
    const min = Number(form.minStock);

    if (!form.name.trim()) nextErrors.name = t.validation.required;
    if (!form.sku.trim()) nextErrors.sku = t.validation.required;
    if (!form.category.trim()) nextErrors.category = t.validation.required;
    if (!form.unit.trim()) nextErrors.unit = t.validation.required;

    if (form.costPrice === '' || Number.isNaN(cost) || cost < 0) {
      nextErrors.costPrice = t.validation.nonNegative;
    }
    if (form.sellPrice === '' || Number.isNaN(sell) || sell <= 0) {
      nextErrors.sellPrice = t.validation.positiveNumber;
    }
    if (form.quantity === '' || Number.isNaN(qty) || qty < 0) {
      nextErrors.quantity = t.validation.nonNegative;
    }
    if (form.minStock === '' || Number.isNaN(min) || min < 0) {
      nextErrors.minStock = t.validation.nonNegative;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category.trim(),
      costPrice: cost,
      sellPrice: sell,
      quantity: Math.round(qty),
      minStock: Math.round(min),
      unit: form.unit.trim(),
    };

    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
    } else {
      addProduct(payload);
    }
    setModalOpen(false);
  };

  const belowCostWarning =
    form.costPrice !== '' &&
    form.sellPrice !== '' &&
    Number(form.sellPrice) > 0 &&
    Number(form.sellPrice) < Number(form.costPrice);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.products.title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.products.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.actions.addProduct}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.products.totalSkus}</span>
          <div className="mt-1.5 text-lg sm:text-xl font-bold font-mono-num text-slate-900 dark:text-white">
            {formatNumber(totals.skus)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.products.totalUnits}</span>
          <div className="mt-1.5 text-lg sm:text-xl font-bold font-mono-num text-slate-900 dark:text-white">
            {formatNumber(totals.units)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.products.costValue}</span>
          <div className="mt-1.5 text-lg sm:text-xl font-bold font-mono-num text-slate-900 dark:text-white">
            {formatIQD(totals.costValue, lang)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.products.retailValue}</span>
          <div className="mt-1.5 text-lg sm:text-xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatIQD(totals.retailValue, lang)}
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
            className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label={t.products.category}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        >
          <option value="all">{t.products.categoryAll}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <Package className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {t.products.emptyTitle}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">
            {t.products.emptySubtitle}
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.addProduct}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop / Tablet Table */}
          <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 text-start font-medium">{t.products.name}</th>
                    <th className="py-3 px-4 text-start font-medium">{t.products.category}</th>
                    <th className="py-3 px-4 text-end font-medium">{t.products.costPrice}</th>
                    <th className="py-3 px-4 text-end font-medium">{t.products.sellPrice}</th>
                    <th className="py-3 px-4 text-end font-medium">{t.products.profitPerUnit}</th>
                    <th className="py-3 px-4 text-end font-medium">{t.products.quantity}</th>
                    <th className="py-3 px-4 text-end font-medium">{t.products.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredProducts.map((product) => {
                    const unitProfit = product.sellPrice - product.costPrice;
                    const isOut = product.quantity === 0;
                    const isLow = product.quantity > 0 && product.quantity <= product.minStock;
                    return (
                      <tr
                        key={product.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-white">
                            {product.name}
                          </div>
                          <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                            {product.sku}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {product.category}
                        </td>
                        <td className="py-3 px-4 text-end font-mono-num text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatIQD(product.costPrice, lang)}
                        </td>
                        <td className="py-3 px-4 text-end font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatIQD(product.sellPrice, lang)}
                        </td>
                        <td
                          className={`py-3 px-4 text-end font-mono-num font-medium whitespace-nowrap ${
                            unitProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatIQD(unitProfit, lang)}
                        </td>
                        <td className="py-3 px-4 text-end font-mono-num whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              isOut
                                ? 'text-rose-600 dark:text-rose-400'
                                : isLow
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {product.quantity}
                          </span>{' '}
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {product.unit}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              aria-label={t.actions.edit}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(product)}
                              aria-label={t.actions.delete}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredProducts.map((product) => {
              const unitProfit = product.sellPrice - product.costPrice;
              const isOut = product.quantity === 0;
              const isLow = product.quantity > 0 && product.quantity <= product.minStock;
              return (
                <div
                  key={product.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {product.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {product.category} · <span className="font-mono-num">{product.sku}</span>
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <span
                        className={`font-mono-num text-sm font-bold ${
                          isOut
                            ? 'text-rose-600 dark:text-rose-400'
                            : isLow
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {product.quantity} {product.unit}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <span className="block text-slate-500 dark:text-slate-400">{t.products.costPrice}</span>
                      <span className="font-mono-num font-medium text-slate-800 dark:text-slate-200">
                        {formatIQD(product.costPrice, lang)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500 dark:text-slate-400">{t.products.sellPrice}</span>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                        {formatIQD(product.sellPrice, lang)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500 dark:text-slate-400">{t.products.profitPerUnit}</span>
                      <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatIQD(unitProfit, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.actions.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.actions.delete}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? t.products.editProduct : t.products.addProductTitle}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {t.products.name}
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.sku}
              </label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.sku && <p className="text-xs text-rose-600 mt-1">{errors.sku}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.category}
              </label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.category && <p className="text-xs text-rose-600 mt-1">{errors.category}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.costPrice}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.costPrice && <p className="text-xs text-rose-600 mt-1">{errors.costPrice}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.sellPrice}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={form.sellPrice}
                onChange={(e) => setForm({ ...form, sellPrice: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.sellPrice && <p className="text-xs text-rose-600 mt-1">{errors.sellPrice}</p>}
            </div>
          </div>

          {belowCostWarning && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{t.products.belowCostWarn}</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.quantity}
              </label>
              <input
                type="number"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.quantity && <p className="text-xs text-rose-600 mt-1">{errors.quantity}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.minStock}
              </label>
              <input
                type="number"
                min="0"
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.minStock && <p className="text-xs text-rose-600 mt-1">{errors.minStock}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t.products.unit}
              </label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {errors.unit && <p className="text-xs text-rose-600 mt-1">{errors.unit}</p>}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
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
          if (deleteTarget) deleteProduct(deleteTarget.id);
        }}
        title={t.actions.delete}
        message={`${t.products.deleteConfirm}${deleteTarget ? ` (${deleteTarget.name})` : ''}`}
      />
    </div>
  );
};
