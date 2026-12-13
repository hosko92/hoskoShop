import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { PaymentMethod, Sale } from '../types';
import { formatDateTime, formatIQD } from '../utils/format';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Modal } from './ui/Modal';

interface SalesViewProps {
  focusNewSaleToken?: number;
}

interface CartLine {
  productId: string;
  quantity: number;
  unitPriceInput: string;
}

export const SalesView: React.FC<SalesViewProps> = ({ focusNewSaleToken }) => {
  const { state, lang, t, recordSale, deleteSale } = useShop();

  const [tab, setTab] = useState<'new' | 'history'>('new');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Sale | null>(null);

  useEffect(() => {
    if (focusNewSaleToken && focusNewSaleToken > 0) {
      setTab('new');
    }
  }, [focusNewSaleToken]);

  const availableProducts = useMemo(
    () => state.products.filter((p) => p.quantity > 0),
    [state.products]
  );

  const cartDetails = useMemo(() => {
    let subtotal = 0;
    let costSum = 0;
    const lines = cart
      .map((line) => {
        const product = state.products.find((p) => p.id === line.productId);
        if (!product) return null;
        const parsedPrice = Number(line.unitPriceInput);
        const unitPrice =
          line.unitPriceInput !== '' && Number.isFinite(parsedPrice) && parsedPrice >= 0
            ? parsedPrice
            : 0;
        const lineTotal = unitPrice * line.quantity;
        subtotal += lineTotal;
        costSum += product.costPrice * line.quantity;
        return {
          product,
          quantity: line.quantity,
          unitPriceInput: line.unitPriceInput,
          unitPrice,
          lineTotal,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const discVal = Math.max(0, Number(discount) || 0);
    const netTotal = Math.max(0, subtotal - discVal);
    const estProfit = netTotal - costSum;
    const paidVal =
      paymentMethod === 'cash'
        ? netTotal
        : paymentMethod === 'credit'
        ? 0
        : Math.max(0, Number(paidAmount) || 0);
    const remainingDebt = Math.max(0, netTotal - paidVal);

    return {
      lines,
      subtotal,
      discVal,
      netTotal,
      estProfit,
      paidVal,
      remainingDebt,
    };
  }, [cart, state.products, discount, paymentMethod, paidAmount]);

  const handleAddProductToCart = (productId: string) => {
    if (!productId) return;
    const product = state.products.find((p) => p.id === productId);
    if (!product || product.quantity <= 0) return;

    setFormError(null);
    setSuccessMsg(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === productId);
      if (existing) {
        if (existing.quantity >= product.quantity) return prev;
        return prev.map((l) =>
          l.productId === productId ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { productId, quantity: 1, unitPriceInput: String(product.sellPrice) }];
    });
    setSelectedProductId('');
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((l) => l.productId !== productId));
      return;
    }
    const clamped = Math.min(product.quantity, Math.max(1, Math.round(nextQty)));
    setCart((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, quantity: clamped } : l))
    );
  };

  const updateCartUnitPrice = (productId: string, rawVal: string) => {
    setCart((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, unitPriceInput: rawVal } : l))
    );
  };

  const handleCompleteSale = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    const invalidPrice = cart.some((line) => {
      const p = Number(line.unitPriceInput);
      return line.unitPriceInput === '' || Number.isNaN(p) || p < 0;
    });
    if (invalidPrice) {
      setFormError(t.validation.nonNegative);
      return;
    }

    const res = recordSale({
      items: cart.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        unitPrice: Number(line.unitPriceInput),
      })),
      discount: Number(discount) || 0,
      paymentMethod,
      paidAmount: Number(paidAmount) || 0,
      customerName,
      customerPhone,
      notes,
    });

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setCart([]);
    setDiscount('0');
    setPaymentMethod('cash');
    setPaidAmount('0');
    setCustomerName('');
    setCustomerPhone('');
    setNotes('');
    setSuccessMsg(`${t.sales.saleSuccess} (${res.sale.invoiceNumber})`);
  };

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.sales.filter((s) => {
      const matchMethod = paymentFilter === 'all' || s.paymentMethod === paymentFilter;
      const matchSearch =
        !q ||
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q);
      return matchMethod && matchSearch;
    });
  }, [state.sales, search, paymentFilter]);

  return (
    <div className="space-y-6">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.sales.title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.sales.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'new'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.sales.newInvoice}
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'history'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.sales.salesHistory} ({state.sales.length})
          </button>
        </div>
      </div>

      {tab === 'new' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Product Picker + Cart */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                {t.sales.addToCart}
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  value={selectedProductId}
                  onChange={(e) => handleAddProductToCart(e.target.value)}
                  className="flex-1 min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  <option value="">{t.sales.selectProduct}</option>
                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatIQD(p.sellPrice, lang)} ({t.sales.stockAvailable}: {p.quantity})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Tap Product Chips for Mobile/POS speed */}
              {availableProducts.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  {availableProducts.slice(0, 6).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddProductToCart(p.id)}
                      className="min-h-[48px] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 bg-slate-50/60 dark:bg-slate-950/50 text-start transition-colors"
                    >
                      <span className="block text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {p.name}
                      </span>
                      <span className="block text-[11px] font-mono-num text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {formatIQD(p.sellPrice, lang)} · {p.quantity}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cart Items */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                {t.sales.itemsCount} ({cartDetails.lines.length})
              </h3>

              {cartDetails.lines.length === 0 ? (
                <div className="py-10 text-center text-slate-500 dark:text-slate-400">
                  <ShoppingCart className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                  <p className="text-sm">{t.sales.cartEmpty}</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {cartDetails.lines.map(({ product, quantity, unitPriceInput, lineTotal }) => (
                    <div
                      key={product.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {product.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <label className="text-xs text-slate-500 dark:text-slate-400">
                            {t.sales.price}:
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            value={unitPriceInput}
                            onChange={(e) => updateCartUnitPrice(product.id, e.target.value)}
                            aria-label={`${t.sales.price} - ${product.name}`}
                            className="w-28 min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                          />
                          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                            · {t.sales.stockAvailable}: {product.quantity}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity - 1)}
                            aria-label="Decrease quantity"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min="1"
                            max={product.quantity}
                            value={quantity}
                            onChange={(e) =>
                              updateCartQty(product.id, Number(e.target.value) || 1)
                            }
                            aria-label={t.sales.qty}
                            className="w-12 text-center font-mono-num text-sm font-semibold bg-transparent text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity + 1)}
                            disabled={quantity >= product.quantity}
                            aria-label="Increase quantity"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="min-w-[96px] text-end font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                          {formatIQD(lineTotal, lang)}
                        </div>

                        <button
                          type="button"
                          onClick={() => updateCartQty(product.id, 0)}
                          aria-label={t.actions.delete}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Checkout Summary Form */}
          <form
            onSubmit={handleCompleteSale}
            className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.sales.newInvoice}
            </h3>

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
                {formError}
              </div>
            )}

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.sales.paymentMethod}
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(['cash', 'partial', 'credit'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(method);
                      setFormError(null);
                    }}
                    className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      paymentMethod === method
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.sales[method]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.sales.customerName}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={paymentMethod === 'cash' ? t.sales.walkInCustomer : ''}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.sales.customerPhone}
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0770..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t.sales.discount}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              {paymentMethod === 'partial' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    {t.sales.paidAmount}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.sales.notes}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            {/* Totals Breakdown */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.sales.subtotal}</span>
                <span className="font-mono-num">{formatIQD(cartDetails.subtotal, lang)}</span>
              </div>
              {cartDetails.discVal > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>{t.sales.discount}</span>
                  <span className="font-mono-num">-{formatIQD(cartDetails.discVal, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-1 border-t border-slate-100 dark:border-slate-800">
                <span>{t.sales.netTotal}</span>
                <span className="font-mono-num">{formatIQD(cartDetails.netTotal, lang)}</span>
              </div>
              {cartDetails.remainingDebt > 0 && (
                <div className="flex justify-between text-xs font-medium text-amber-700 dark:text-amber-400">
                  <span>{t.sales.remainingDebt}</span>
                  <span className="font-mono-num">{formatIQD(cartDetails.remainingDebt, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <span>{t.sales.estimatedProfit}</span>
                <span className="font-mono-num">{formatIQD(cartDetails.estProfit, lang)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={cartDetails.lines.length === 0}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold transition-colors"
            >
              {t.sales.submitSale}
            </button>
          </form>
        </div>
      ) : (
        /* Sales History View */
        <div className="space-y-4">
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
              {(['all', 'cash', 'partial', 'credit'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPaymentFilter(f)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    paymentFilter === f
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f === 'all' ? t.sales.filterAll : t.sales[f]}
                </button>
              ))}
            </div>
          </div>

          {filteredSales.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.sales.noSales}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 text-start font-medium">{t.sales.invoiceNo}</th>
                      <th className="py-3 px-4 text-start font-medium">{t.sales.customerName}</th>
                      <th className="py-3 px-4 text-start font-medium hidden md:table-cell">{t.sales.date}</th>
                      <th className="py-3 px-4 text-start font-medium">{t.sales.paymentMethod}</th>
                      <th className="py-3 px-4 text-end font-medium">{t.sales.netTotal}</th>
                      <th className="py-3 px-4 text-end font-medium hidden sm:table-cell">{t.sales.profit}</th>
                      <th className="py-3 px-4 text-end font-medium">{t.products.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredSales.map((sale) => (
                      <tr
                        key={sale.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {sale.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-200">
                          <div>{sale.customerName}</div>
                          <div className="text-xs text-slate-500 md:hidden">
                            {formatDateTime(sale.date, lang)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 hidden md:table-cell whitespace-nowrap">
                          {formatDateTime(sale.date, lang)}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              sale.paymentMethod === 'cash'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : sale.paymentMethod === 'partial'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {t.sales[sale.paymentMethod]}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-end font-mono-num font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatIQD(sale.total, lang)}
                        </td>
                        <td className="py-3 px-4 text-end font-mono-num font-medium text-emerald-700 dark:text-emerald-400 hidden sm:table-cell whitespace-nowrap">
                          {formatIQD(sale.profit, lang)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewSale(sale)}
                              aria-label={t.actions.viewDetails}
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(sale)}
                              aria-label={t.sales.voidSale}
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
        </div>
      )}

      {/* Invoice Detail Modal */}
      <Modal
        open={Boolean(viewSale)}
        onClose={() => setViewSale(null)}
        title={viewSale ? `${t.sales.invoiceDetails} — ${viewSale.invoiceNumber}` : ''}
      >
        {viewSale && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{viewSale.customerName}</span>
              <span>{formatDateTime(viewSale.date, lang)}</span>
            </div>

            <div className="border-t border-b border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {viewSale.items.map((item, idx) => (
                <div key={idx} className="py-2.5 flex justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">
                      {item.productName}
                    </div>
                    <div className="text-xs font-mono-num text-slate-500">
                      {item.quantity} × {formatIQD(item.unitPrice, lang)}
                    </div>
                  </div>
                  <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    {formatIQD(item.total, lang)}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.sales.subtotal}</span>
                <span className="font-mono-num">{formatIQD(viewSale.subtotal, lang)}</span>
              </div>
              {viewSale.discount > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>{t.sales.discount}</span>
                  <span className="font-mono-num">-{formatIQD(viewSale.discount, lang)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base text-slate-900 dark:text-white">
                <span>{t.sales.netTotal}</span>
                <span className="font-mono-num">{formatIQD(viewSale.total, lang)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>{t.sales.paidAmount}</span>
                <span className="font-mono-num">{formatIQD(viewSale.paidAmount, lang)}</span>
              </div>
              {viewSale.remainingDebt > 0 && (
                <div className="flex justify-between text-amber-700 dark:text-amber-400 font-medium">
                  <span>{t.sales.remainingDebt}</span>
                  <span className="font-mono-num">{formatIQD(viewSale.remainingDebt, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-medium pt-1">
                <span>{t.sales.profit}</span>
                <span className="font-mono-num">{formatIQD(viewSale.profit, lang)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteSale(deleteTarget.id, true);
        }}
        title={t.sales.voidSale}
        message={t.sales.voidConfirm}
      />
    </div>
  );
};
