import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingUp,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { getExpenseCategoryLabel } from '../i18n/translations';
import type { ExpenseCategory } from '../types';
import { formatIQD, toLocalDateInput } from '../utils/format';

type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export const ReportsView: React.FC = () => {
  const { state, lang, t } = useShop();
  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [offset, setOffset] = useState(0); // 0 = current period, -1 = previous, etc.

  const rangeInfo = useMemo(() => {
    const now = new Date();
    let start: Date;
    let end: Date;
    let label = '';

    if (period === 'daily') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 23, 59, 59, 999);
      label = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-IQ' : 'en-GB', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(start);
    } else if (period === 'weekly') {
      // 7-day window ending today + offset*7
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset * 7, 23, 59, 59, 999);
      start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 6, 0, 0, 0, 0);
      const fmt = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-IQ' : 'en-GB', {
        month: 'short',
        day: 'numeric',
      });
      label = `${fmt.format(start)} — ${fmt.format(end)}`;
    } else {
      start = new Date(now.getFullYear(), now.getMonth() + offset, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0, 23, 59, 59, 999);
      label = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-IQ' : 'en-GB', {
        year: 'numeric',
        month: 'long',
      }).format(start);
    }

    return { start, end, label };
  }, [period, offset, lang]);

  const reportData = useMemo(() => {
    const { start, end } = rangeInfo;
    const startMs = start.getTime();
    const endMs = end.getTime();
    const startStr = toLocalDateInput(start);
    const endStr = toLocalDateInput(end);

    const salesInPeriod = state.sales.filter((s) => {
      const ms = new Date(s.date).getTime();
      return ms >= startMs && ms <= endMs;
    });

    const expensesInPeriod = state.expenses.filter(
      (e) => e.date >= startStr && e.date <= endStr
    );

    const revenue = salesInPeriod.reduce((sum, s) => sum + s.total, 0);
    const grossProfit = salesInPeriod.reduce((sum, s) => sum + s.profit, 0);
    const cogs = revenue - grossProfit;
    const expenses = expensesInPeriod.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = grossProfit - expenses;
    const invoiceCount = salesInPeriod.length;
    const avgInvoice = invoiceCount > 0 ? revenue / invoiceCount : 0;

    // Top products
    const prodMap = new Map<
      string,
      { name: string; qty: number; revenue: number; profit: number }
    >();
    for (const s of salesInPeriod) {
      const ratioAfterDiscount = s.subtotal > 0 ? s.total / s.subtotal : 1;
      for (const item of s.items) {
        const prev = prodMap.get(item.productId) || {
          name: item.productName,
          qty: 0,
          revenue: 0,
          profit: 0,
        };
        const itemRev = item.total * ratioAfterDiscount;
        const itemProfit = itemRev - item.costPrice * item.quantity;
        prev.qty += item.quantity;
        prev.revenue += itemRev;
        prev.profit += itemProfit;
        prodMap.set(item.productId, prev);
      }
    }
    const topProducts = Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    // Expenses by category
    const expCatMap = new Map<ExpenseCategory, number>();
    for (const e of expensesInPeriod) {
      expCatMap.set(e.category, (expCatMap.get(e.category) || 0) + e.amount);
    }
    const expensesByCategory = Array.from(expCatMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    // Chart buckets
    const buckets: { label: string; sales: number; expenses: number; profit: number }[] = [];
    if (period === 'daily') {
      const slots = [
        { label: '00-06', minH: 0, maxH: 5 },
        { label: '06-12', minH: 6, maxH: 11 },
        { label: '12-18', minH: 12, maxH: 17 },
        { label: '18-24', minH: 18, maxH: 23 },
      ];
      for (const sl of slots) {
        const slotSales = salesInPeriod.filter((s) => {
          const h = new Date(s.date).getHours();
          return h >= sl.minH && h <= sl.maxH;
        });
        const sTotal = slotSales.reduce((acc, s) => acc + s.total, 0);
        const pTotal = slotSales.reduce((acc, s) => acc + s.profit, 0);
        buckets.push({
          label: sl.label,
          sales: sTotal,
          expenses: sl.minH === 12 ? expenses : 0,
          profit: pTotal - (sl.minH === 12 ? expenses : 0),
        });
      }
    } else if (period === 'weekly') {
      for (let i = 0; i < 7; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const key = toLocalDateInput(d);
        const daySales = salesInPeriod.filter((s) => toLocalDateInput(new Date(s.date)) === key);
        const dayExp = expensesInPeriod.filter((e) => e.date === key);
        const sTotal = daySales.reduce((acc, s) => acc + s.total, 0);
        const gTotal = daySales.reduce((acc, s) => acc + s.profit, 0);
        const eTotal = dayExp.reduce((acc, e) => acc + e.amount, 0);
        buckets.push({
          label: new Intl.DateTimeFormat(lang === 'ar' ? 'ar-IQ' : 'en-GB', {
            weekday: 'short',
          }).format(d),
          sales: sTotal,
          expenses: eTotal,
          profit: gTotal - eTotal,
        });
      }
    } else {
      // Monthly: 4 week buckets
      const daysInMonth = end.getDate();
      const ranges = [
        { label: '1-7', from: 1, to: 7 },
        { label: '8-14', from: 8, to: 14 },
        { label: '15-21', from: 15, to: 21 },
        { label: `22-${daysInMonth}`, from: 22, to: daysInMonth },
      ];
      for (const r of ranges) {
        const wSales = salesInPeriod.filter((s) => {
          const day = new Date(s.date).getDate();
          return day >= r.from && day <= r.to;
        });
        const wExp = expensesInPeriod.filter((e) => {
          const day = Number(e.date.split('-')[2]);
          return day >= r.from && day <= r.to;
        });
        const sTotal = wSales.reduce((acc, s) => acc + s.total, 0);
        const gTotal = wSales.reduce((acc, s) => acc + s.profit, 0);
        const eTotal = wExp.reduce((acc, e) => acc + e.amount, 0);
        buckets.push({
          label: r.label,
          sales: sTotal,
          expenses: eTotal,
          profit: gTotal - eTotal,
        });
      }
    }

    return {
      revenue,
      cogs,
      grossProfit,
      expenses,
      netProfit,
      invoiceCount,
      avgInvoice,
      topProducts,
      expensesByCategory,
      buckets,
    };
  }, [rangeInfo, state.sales, state.expenses, period, lang]);

  const maxBucket = useMemo(() => {
    const m = reportData.buckets.reduce(
      (acc, b) => Math.max(acc, b.sales, b.expenses, Math.abs(b.profit)),
      0
    );
    return m > 0 ? m : 100000;
  }, [reportData.buckets]);

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value (IQD)'],
      [t.reports.revenue, String(reportData.revenue)],
      [t.reports.cogs, String(reportData.cogs)],
      [t.reports.grossProfit, String(reportData.grossProfit)],
      [t.reports.expenses, String(reportData.expenses)],
      [t.reports.netProfit, String(reportData.netProfit)],
      [t.reports.invoiceCount, String(reportData.invoiceCount)],
      [],
      [t.products.name, t.reports.soldQty, t.reports.productRevenue, t.reports.productProfit],
      ...reportData.topProducts.map((p) => [
        p.name,
        String(p.qty),
        String(p.revenue),
        String(p.profit),
      ]),
    ];

    const csvContent =
      '\uFEFF' +
      rows
        .map((row) =>
          row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hoskoShop-${period}-report.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header + Period Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.reports.title}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.reports.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            {(
              [
                { id: 'daily', label: t.reports.daily },
                { id: 'weekly', label: t.reports.weekly },
                { id: 'monthly', label: t.reports.monthly },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPeriod(p.id);
                  setOffset(0);
                }}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  period === p.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t.actions.exportCsv}</span>
          </button>
        </div>
      </div>

      {/* Period Navigation Bar */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOffset((v) => v - 1)}
          aria-label={t.reports.previous}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1"
        >
          {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          <span className="hidden sm:inline">{t.reports.previous}</span>
        </button>

        <div className="text-center">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            {rangeInfo.label}
          </div>
          {offset !== 0 && (
            <button
              type="button"
              onClick={() => setOffset(0)}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline mt-0.5"
            >
              {t.reports.today}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOffset((v) => Math.min(0, v + 1))}
          disabled={offset >= 0}
          aria-label={t.reports.next}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1"
        >
          <span className="hidden sm:inline">{t.reports.next}</span>
          {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Financial Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.reports.revenue}</span>
          <div className="mt-1.5 text-lg font-bold font-mono-num text-slate-900 dark:text-white">
            {formatIQD(reportData.revenue, lang)}
          </div>
          <span className="text-[11px] font-mono-num text-slate-500">
            {reportData.invoiceCount} {t.dashboard.invoicesCount}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.reports.cogs}</span>
          <div className="mt-1.5 text-lg font-bold font-mono-num text-slate-700 dark:text-slate-200">
            {formatIQD(reportData.cogs, lang)}
          </div>
          <span className="text-[11px] font-mono-num text-slate-500">
            {t.reports.avgInvoice}: {formatIQD(reportData.avgInvoice, lang)}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.reports.grossProfit}</span>
          <div className="mt-1.5 text-lg font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            {formatIQD(reportData.grossProfit, lang)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.reports.expenses}</span>
          <div className="mt-1.5 text-lg font-bold font-mono-num text-rose-600 dark:text-rose-400">
            {formatIQD(reportData.expenses, lang)}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">{t.reports.netProfit}</span>
          <div
            className={`mt-1.5 text-lg font-bold font-mono-num ${
              reportData.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatIQD(reportData.netProfit, lang)}
          </div>
        </div>
      </div>

      {/* Chart */}
      <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.reports.performanceChart}</span>
          </h3>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
              {t.reports.revenue}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              {t.reports.expenses}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" />
              {t.reports.netProfit}
            </span>
          </div>
        </div>

        <div className="h-[220px] flex items-end gap-3 pt-4">
          {reportData.buckets.map((b, idx) => {
            const sH = Math.max(b.sales > 0 ? 6 : 2, Math.round((b.sales / maxBucket) * 165));
            const eH = Math.max(b.expenses > 0 ? 6 : 0, Math.round((b.expenses / maxBucket) * 165));
            const pH = Math.max(b.profit !== 0 ? 6 : 0, Math.round((Math.abs(b.profit) / maxBucket) * 165));
            return (
              <div
                key={idx}
                className="flex-1 flex flex-col items-center gap-2"
                title={`${b.label} | ${t.reports.revenue}: ${formatIQD(b.sales, lang)} | ${t.reports.expenses}: ${formatIQD(b.expenses, lang)} | ${t.reports.netProfit}: ${formatIQD(b.profit, lang)}`}
              >
                <div className="w-full h-[175px] flex items-end justify-center gap-1 sm:gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-1">
                  <div
                    className="w-3 sm:w-5 rounded-t-md bg-emerald-600 transition-all"
                    style={{ height: `${sH}px` }}
                  />
                  {b.expenses > 0 && (
                    <div
                      className="w-3 sm:w-5 rounded-t-md bg-rose-500 transition-all"
                      style={{ height: `${eH}px` }}
                    />
                  )}
                  {b.profit !== 0 && (
                    <div
                      className={`w-3 sm:w-5 rounded-t-md transition-all ${
                        b.profit >= 0 ? 'bg-sky-500' : 'bg-amber-500'
                      }`}
                      style={{ height: `${pH}px` }}
                    />
                  )}
                </div>
                <span className="text-xs font-mono-num text-slate-600 dark:text-slate-400">
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            {t.reports.topProducts}
          </h3>
          {reportData.topProducts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              {t.reports.noDataPeriod}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reportData.topProducts.map((item, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {t.reports.soldQty}:{' '}
                      <span className="font-mono-num font-semibold">{item.qty}</span>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="font-mono-num font-semibold text-slate-900 dark:text-white">
                      {formatIQD(item.revenue, lang)}
                    </div>
                    <div className="text-xs font-mono-num text-emerald-700 dark:text-emerald-400">
                      +{formatIQD(item.profit, lang)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Expenses by Category */}
        <section className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            {t.reports.expensesByCategory}
          </h3>
          {reportData.expensesByCategory.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              {t.reports.noDataPeriod}
            </p>
          ) : (
            <div className="space-y-3.5">
              {reportData.expensesByCategory.map((item) => {
                const pct =
                  reportData.expenses > 0
                    ? Math.round((item.amount / reportData.expenses) * 100)
                    : 0;
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {getExpenseCategoryLabel(item.category, lang)}
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                        {formatIQD(item.amount, lang)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
