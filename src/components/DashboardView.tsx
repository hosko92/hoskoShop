import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  DollarSign,
  Download,
  HandCoins,
  Plus,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { PageId } from '../types';
import { formatDateTime, formatIQD } from '../utils/format';

interface DashboardViewProps {
  onNavigate: (page: PageId) => void;
  onQuickSale: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onQuickSale,
  onExportBackup,
  onImportBackup,
}) => {
  const { state, lang, t } = useShop();
  const [trendRange, setTrendRange] = useState<'7d' | '30d'>('7d');

  const summary = useMemo(() => {
    const totalSales = state.sales.reduce((sum, s) => sum + s.total, 0);
    const grossProfit = state.sales.reduce((sum, s) => sum + s.profit, 0);
    const totalExpenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = grossProfit - totalExpenses;
    const customerReceivables = state.customerDebts.reduce(
      (sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount),
      0
    );
    const supplierPayables = state.supplierDebts.reduce(
      (sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount),
      0
    );
    const margin = totalSales > 0 ? Math.round((netProfit / totalSales) * 100) : 0;

    return {
      totalSales,
      grossProfit,
      totalExpenses,
      netProfit,
      customerReceivables,
      supplierPayables,
      totalDebts: customerReceivables + supplierPayables,
      margin,
    };
  }, [state]);

  const lowStockProducts = useMemo(() => {
    return state.products
      .filter((p) => p.quantity <= p.minStock)
      .sort((a, b) => a.quantity - b.quantity);
  }, [state.products]);

  const recentSales = useMemo(() => {
    return [...state.sales]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 6);
  }, [state.sales]);

  const chartData = useMemo(() => {
    const days = trendRange === '7d' ? 7 : 30;
    const buckets: {
      key: string;
      label: string;
      sales: number;
      expenses: number;
      profit: number;
    }[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const label = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-IQ' : 'en-GB', {
        month: 'numeric',
        day: 'numeric',
      }).format(d);
      buckets.push({ key, label, sales: 0, expenses: 0, profit: 0 });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    for (const s of state.sales) {
      const d = new Date(s.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const b = bucketMap.get(key);
      if (b) {
        b.sales += s.total;
        b.profit += s.profit;
      }
    }

    for (const e of state.expenses) {
      const b = bucketMap.get(e.date);
      if (b) {
        b.expenses += e.amount;
        b.profit -= e.amount;
      }
    }

    return buckets;
  }, [state.sales, state.expenses, trendRange, lang]);

  const maxChartVal = useMemo(() => {
    const m = chartData.reduce(
      (acc, d) => Math.max(acc, d.sales, d.expenses, Math.abs(d.profit)),
      0
    );
    return m > 0 ? m : 100000;
  }, [chartData]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.dashboard.title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickSale}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.newSale}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4 text-slate-500" />
            <span>{t.nav.reports}</span>
          </button>
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.backup.exportBtn}</span>
          </button>
          <button
            type="button"
            onClick={onImportBackup}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-slate-500" />
            <span>{t.backup.importBtn}</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Total Sales */}
        <button
          type="button"
          onClick={() => onNavigate('sales')}
          className="text-start p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.totalSales}
            </span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShoppingCart className="w-4.5 h-4.5" />
            </span>
          </div>
          <div className="mt-3 text-xl sm:text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
            {formatIQD(summary.totalSales, lang)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono-num font-medium text-slate-700 dark:text-slate-300">
              {state.sales.length}
            </span>
            <span>{t.dashboard.invoicesCount}</span>
          </div>
        </button>

        {/* Total Expenses */}
        <button
          type="button"
          onClick={() => onNavigate('expenses')}
          className="text-start p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.totalExpenses}
            </span>
            <span className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Receipt className="w-4.5 h-4.5" />
            </span>
          </div>
          <div className="mt-3 text-xl sm:text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
            {formatIQD(summary.totalExpenses, lang)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono-num font-medium text-slate-700 dark:text-slate-300">
              {state.expenses.length}
            </span>
            <span>{t.expenses.expenseCount}</span>
          </div>
        </button>

        {/* Net Profit */}
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="text-start p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.netProfit}
            </span>
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                summary.netProfit >= 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
              }`}
            >
              <TrendingUp className="w-4.5 h-4.5" />
            </span>
          </div>
          <div
            className={`mt-3 text-xl sm:text-2xl font-bold font-mono-num ${
              summary.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatIQD(summary.netProfit, lang)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{t.dashboard.margin}:</span>
            <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
              {summary.margin}%
            </span>
          </div>
        </button>

        {/* Debts Overview */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.dashboard.totalDebts}
            </span>
            <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <HandCoins className="w-4.5 h-4.5" />
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              onClick={() => onNavigate('customer-debts')}
              className="w-full flex items-center justify-between text-xs hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors py-0.5"
            >
              <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <ArrowDownRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                {t.dashboard.customerReceivables}
              </span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatIQD(summary.customerReceivables, lang)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('supplier-debts')}
              className="w-full flex items-center justify-between text-xs hover:text-rose-600 dark:hover:text-rose-400 transition-colors py-0.5"
            >
              <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <ArrowUpRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                {t.dashboard.supplierPayables}
              </span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatIQD(summary.supplierPayables, lang)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Analytics + Operational Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Sales & Expenses Trend Chart */}
        <section className="xl:col-span-2 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {t.dashboard.salesTrend}
              </h3>
              <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                  {t.dashboard.totalSales}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
                  {t.dashboard.totalExpenses}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setTrendRange('7d')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  trendRange === '7d'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.dashboard.last7Days}
              </button>
              <button
                type="button"
                onClick={() => setTrendRange('30d')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  trendRange === '30d'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.dashboard.last30Days}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[220px] flex items-end gap-1.5 sm:gap-2 pt-4 pb-1 overflow-x-auto">
            {chartData.map((d) => {
              const salesH = Math.max(4, Math.round((d.sales / maxChartVal) * 165));
              const expH = Math.max(d.expenses > 0 ? 4 : 0, Math.round((d.expenses / maxChartVal) * 165));
              return (
                <div
                  key={d.key}
                  className="flex-1 min-w-[24px] flex flex-col items-center gap-1.5 group"
                  title={`${d.label} · ${t.dashboard.totalSales}: ${formatIQD(d.sales, lang)} · ${t.dashboard.totalExpenses}: ${formatIQD(d.expenses, lang)}`}
                >
                  <div className="w-full h-[175px] flex items-end justify-center gap-1 border-b border-slate-200 dark:border-slate-800 pb-1">
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-md bg-emerald-600/90 group-hover:bg-emerald-500 transition-all"
                      style={{ height: `${d.sales > 0 ? salesH : 2}px` }}
                    />
                    {d.expenses > 0 && (
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t-md bg-rose-500/85 group-hover:bg-rose-400 transition-all"
                        style={{ height: `${expH}px` }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {trendRange === '7d' ? d.label : d.label.split('/')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Low Stock Alerts Panel */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{t.dashboard.lowStockAlerts}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              {t.nav.inventory}
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500 dark:text-slate-400">
              <Boxes className="w-8 h-8 mb-2 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm">{t.dashboard.allStockHealthy}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {lowStockProducts.slice(0, 5).map((item) => {
                const isOut = item.quantity === 0;
                return (
                  <div
                    key={item.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.sku} ·{' '}
                        <span
                          className={
                            isOut
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {isOut ? t.dashboard.outOfStock : t.dashboard.lowStock}
                        </span>
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <span className="block font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                        {item.quantity} {item.unit}
                      </span>
                      <span className="block text-[11px] font-mono-num text-slate-400">
                        min: {item.minStock}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 mt-auto border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {t.actions.addProduct}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {t.actions.addExpense}
            </button>
          </div>
        </section>
      </div>

      {/* Recent Sales Table */}
      <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <DollarSign className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.dashboard.recentSales}</span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            {t.actions.all}
          </button>
        </div>

        {recentSales.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            {t.dashboard.noRecentSales}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 text-start font-medium">{t.sales.invoiceNo}</th>
                  <th className="py-2.5 px-3 text-start font-medium">{t.sales.customerName}</th>
                  <th className="py-2.5 px-3 text-start font-medium hidden sm:table-cell">{t.sales.date}</th>
                  <th className="py-2.5 px-3 text-start font-medium hidden md:table-cell">{t.sales.paymentMethod}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t.sales.netTotal}</th>
                  <th className="py-2.5 px-3 text-end font-medium">{t.sales.profit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-mono-num font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {sale.invoiceNumber}
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-200">
                      {sale.customerName}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell whitespace-nowrap">
                      {formatDateTime(sale.date, lang)}
                    </td>
                    <td className="py-3 px-3 text-xs hidden md:table-cell whitespace-nowrap">
                      <span
                        className={
                          sale.paymentMethod === 'cash'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : sale.paymentMethod === 'partial'
                            ? 'text-amber-700 dark:text-amber-400 font-medium'
                            : 'text-rose-700 dark:text-rose-400 font-medium'
                        }
                      >
                        {t.sales[sale.paymentMethod]}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-end font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatIQD(sale.total, lang)}
                    </td>
                    <td className="py-3 px-3 text-end font-mono-num font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatIQD(sale.profit, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
