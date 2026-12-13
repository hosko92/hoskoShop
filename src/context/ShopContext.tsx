import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createSampleShopState } from '../data/sampleData';
import { translations } from '../i18n/translations';
import type {
  CustomerDebt,
  Expense,
  Language,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  ShopState,
  SupplierDebt,
  Theme,
} from '../types';
import { generateId, toLocalDateInput } from '../utils/format';

const STORAGE_KEY = 'hoskoshop_state_v1';

interface NewSaleInput {
  items: { productId: string; quantity: number; unitPrice?: number }[];
  discount: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  customerName: string;
  customerPhone?: string;
  notes?: string;
}

interface ShopContextValue {
  state: ShopState;
  lang: Language;
  theme: Theme;
  t: (typeof translations)[Language];
  toggleLanguage: () => void;
  toggleTheme: () => void;
  addProduct: (input: Omit<Product, 'id' | 'updatedAt'>) => void;
  updateProduct: (id: string, input: Omit<Product, 'id' | 'updatedAt'>) => void;
  deleteProduct: (id: string) => void;
  adjustStock: (id: string, newQuantity: number, newMinStock?: number) => void;
  recordSale: (input: NewSaleInput) => { ok: true; sale: Sale } | { ok: false; error: string };
  deleteSale: (id: string, restoreStock: boolean) => void;
  addExpense: (input: Omit<Expense, 'id' | 'createdAt'>) => void;
  updateExpense: (id: string, input: Omit<Expense, 'id' | 'createdAt'>) => void;
  deleteExpense: (id: string) => void;
  addCustomerDebt: (input: Omit<CustomerDebt, 'id' | 'createdAt' | 'payments'>) => void;
  updateCustomerDebt: (
    id: string,
    input: Pick<CustomerDebt, 'customerName' | 'phone' | 'description' | 'totalAmount' | 'dueDate'>
  ) => void;
  recordCustomerPayment: (debtId: string, amount: number, note?: string) => void;
  deleteCustomerDebt: (id: string) => void;
  addSupplierDebt: (input: Omit<SupplierDebt, 'id' | 'createdAt' | 'payments'>) => void;
  updateSupplierDebt: (
    id: string,
    input: Pick<
      SupplierDebt,
      'supplierName' | 'phone' | 'invoiceRef' | 'description' | 'totalAmount' | 'dueDate'
    >
  ) => void;
  recordSupplierPayment: (debtId: string, amount: number, note?: string) => void;
  deleteSupplierDebt: (id: string) => void;
  restoreBackup: (backupState: ShopState) => void;
  resetSampleData: () => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

function loadInitialState(): ShopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ShopState>;
      if (
        parsed &&
        parsed.settings &&
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.sales) &&
        Array.isArray(parsed.expenses) &&
        Array.isArray(parsed.customerDebts) &&
        Array.isArray(parsed.supplierDebts)
      ) {
        return parsed as ShopState;
      }
    }
  } catch {
    // Fallback to sample data if localStorage is unavailable or corrupt
  }
  return createSampleShopState();
}

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ShopState>(loadInitialState);

  const lang = state.settings.language;
  const theme = state.settings.theme;
  const t = translations[lang];

  // Sync HTML lang, dir, and .dark class
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [lang, theme]);

  // Persist to localStorage on every state update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const value = useMemo<ShopContextValue>(() => {
    const toggleLanguage = () => {
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          language: prev.settings.language === 'ar' ? 'en' : 'ar',
        },
      }));
    };

    const toggleTheme = () => {
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          theme: prev.settings.theme === 'light' ? 'dark' : 'light',
        },
      }));
    };

    const addProduct = (input: Omit<Product, 'id' | 'updatedAt'>) => {
      const newProduct: Product = {
        ...input,
        id: generateId('prod'),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
      }));
    };

    const updateProduct = (id: string, input: Omit<Product, 'id' | 'updatedAt'>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id ? { ...p, ...input, updatedAt: new Date().toISOString() } : p
        ),
      }));
    };

    const deleteProduct = (id: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
    };

    const adjustStock = (id: string, newQuantity: number, newMinStock?: number) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === id
            ? {
                ...p,
                quantity: Math.max(0, Math.round(newQuantity)),
                minStock:
                  newMinStock !== undefined ? Math.max(0, Math.round(newMinStock)) : p.minStock,
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
    };

    const recordSale = (
      input: NewSaleInput
    ): { ok: true; sale: Sale } | { ok: false; error: string } => {
      const curLang = state.settings.language;
      const v = translations[curLang].validation;

      if (!input.items.length) {
        return { ok: false, error: v.emptyCart };
      }

      const saleItems: SaleItem[] = [];
      let subtotal = 0;
      let costSum = 0;

      for (const line of input.items) {
        const product = state.products.find((p) => p.id === line.productId);
        if (!product || line.quantity <= 0) {
          return { ok: false, error: v.positiveNumber };
        }
        if (line.quantity > product.quantity) {
          return { ok: false, error: `${v.exceedsStock}: ${product.name}` };
        }
        const unitPrice =
          line.unitPrice !== undefined && Number.isFinite(line.unitPrice) && line.unitPrice >= 0
            ? line.unitPrice
            : product.sellPrice;
        const lineTotal = unitPrice * line.quantity;
        subtotal += lineTotal;
        costSum += product.costPrice * line.quantity;
        saleItems.push({
          productId: product.id,
          productName: product.name,
          quantity: line.quantity,
          unitPrice,
          costPrice: product.costPrice,
          total: lineTotal,
        });
      }

      const discount = Math.max(0, Number(input.discount) || 0);
      if (discount > subtotal) {
        return { ok: false, error: v.discountExceeds };
      }

      const total = subtotal - discount;
      const paidAmount =
        input.paymentMethod === 'cash'
          ? total
          : input.paymentMethod === 'credit'
          ? 0
          : Math.max(0, Number(input.paidAmount) || 0);

      if (paidAmount > total) {
        return { ok: false, error: v.paidExceedsTotal };
      }

      const remainingDebt = total - paidAmount;
      if (remainingDebt > 0 && !input.customerName.trim()) {
        return { ok: false, error: v.customerRequiredForDebt };
      }

      const profit = total - costSum;
      const maxNum = state.sales.reduce((acc, s) => {
        const match = s.invoiceNumber.match(/\d+/);
        return match ? Math.max(acc, Number(match[0])) : acc;
      }, 1000);
      const invoiceNumber = `INV-${maxNum + 1}`;
      const nowIso = new Date().toISOString();

      const newSale: Sale = {
        id: generateId('sale'),
        invoiceNumber,
        date: nowIso,
        customerName:
          input.customerName.trim() || translations[curLang].sales.walkInCustomer,
        customerPhone: input.customerPhone?.trim() || undefined,
        items: saleItems,
        subtotal,
        discount,
        total,
        paidAmount,
        remainingDebt,
        profit,
        paymentMethod:
          remainingDebt === 0 ? 'cash' : paidAmount === 0 ? 'credit' : 'partial',
        notes: input.notes?.trim() || undefined,
      };

      const due = new Date();
      due.setDate(due.getDate() + 14);

      const newDebt: CustomerDebt | null =
        remainingDebt > 0
          ? {
              id: generateId('cdebt'),
              customerName: input.customerName.trim(),
              phone: input.customerPhone?.trim() || '',
              description: `${invoiceNumber} (${saleItems.map((i) => i.productName).join('، ')})`,
              totalAmount: remainingDebt,
              paidAmount: 0,
              dueDate: toLocalDateInput(due),
              createdAt: nowIso,
              saleId: newSale.id,
              payments: [],
            }
          : null;

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          const sold = saleItems.find((si) => si.productId === p.id);
          if (!sold) return p;
          return {
            ...p,
            quantity: Math.max(0, p.quantity - sold.quantity),
            updatedAt: nowIso,
          };
        }),
        sales: [newSale, ...prev.sales],
        customerDebts: newDebt ? [newDebt, ...prev.customerDebts] : prev.customerDebts,
      }));

      return { ok: true, sale: newSale };
    };

    const deleteSale = (id: string, restoreStock: boolean) => {
      setState((prev) => {
        const target = prev.sales.find((s) => s.id === id);
        if (!target) return prev;
        const nowIso = new Date().toISOString();
        return {
          ...prev,
          products: restoreStock
            ? prev.products.map((p) => {
                const line = target.items.find((i) => i.productId === p.id);
                if (!line) return p;
                return {
                  ...p,
                  quantity: p.quantity + line.quantity,
                  updatedAt: nowIso,
                };
              })
            : prev.products,
          sales: prev.sales.filter((s) => s.id !== id),
          customerDebts: prev.customerDebts.filter((d) => d.saleId !== id),
        };
      });
    };

    const addExpense = (input: Omit<Expense, 'id' | 'createdAt'>) => {
      const exp: Expense = {
        ...input,
        id: generateId('exp'),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        expenses: [exp, ...prev.expenses],
      }));
    };

    const updateExpense = (id: string, input: Omit<Expense, 'id' | 'createdAt'>) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...input } : e)),
      }));
    };

    const deleteExpense = (id: string) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    };

    const addCustomerDebt = (input: Omit<CustomerDebt, 'id' | 'createdAt' | 'payments'>) => {
      const nowIso = new Date().toISOString();
      const payments =
        input.paidAmount > 0
          ? [{ id: generateId('cpay'), amount: input.paidAmount, date: nowIso }]
          : [];
      const debt: CustomerDebt = {
        ...input,
        id: generateId('cdebt'),
        createdAt: nowIso,
        payments,
      };
      setState((prev) => ({
        ...prev,
        customerDebts: [debt, ...prev.customerDebts],
      }));
    };

    const updateCustomerDebt = (
      id: string,
      input: Pick<CustomerDebt, 'customerName' | 'phone' | 'description' | 'totalAmount' | 'dueDate'>
    ) => {
      setState((prev) => ({
        ...prev,
        customerDebts: prev.customerDebts.map((d) =>
          d.id === id
            ? {
                ...d,
                ...input,
                paidAmount: Math.min(d.paidAmount, input.totalAmount),
              }
            : d
        ),
      }));
    };

    const recordCustomerPayment = (debtId: string, amount: number, note?: string) => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        customerDebts: prev.customerDebts.map((d) => {
          if (d.id !== debtId) return d;
          const remaining = Math.max(0, d.totalAmount - d.paidAmount);
          const safeAmt = Math.min(remaining, Math.max(0, Number(amount) || 0));
          if (safeAmt <= 0) return d;
          return {
            ...d,
            paidAmount: d.paidAmount + safeAmt,
            payments: [
              {
                id: generateId('cpay'),
                amount: safeAmt,
                date: nowIso,
                note: note?.trim() || undefined,
              },
              ...d.payments,
            ],
          };
        }),
      }));
    };

    const deleteCustomerDebt = (id: string) => {
      setState((prev) => ({
        ...prev,
        customerDebts: prev.customerDebts.filter((d) => d.id !== id),
      }));
    };

    const addSupplierDebt = (input: Omit<SupplierDebt, 'id' | 'createdAt' | 'payments'>) => {
      const nowIso = new Date().toISOString();
      const payments =
        input.paidAmount > 0
          ? [{ id: generateId('spay'), amount: input.paidAmount, date: nowIso }]
          : [];
      const debt: SupplierDebt = {
        ...input,
        id: generateId('sdebt'),
        createdAt: nowIso,
        payments,
      };
      setState((prev) => ({
        ...prev,
        supplierDebts: [debt, ...prev.supplierDebts],
      }));
    };

    const updateSupplierDebt = (
      id: string,
      input: Pick<
        SupplierDebt,
        'supplierName' | 'phone' | 'invoiceRef' | 'description' | 'totalAmount' | 'dueDate'
      >
    ) => {
      setState((prev) => ({
        ...prev,
        supplierDebts: prev.supplierDebts.map((d) =>
          d.id === id
            ? {
                ...d,
                ...input,
                paidAmount: Math.min(d.paidAmount, input.totalAmount),
              }
            : d
        ),
      }));
    };

    const recordSupplierPayment = (debtId: string, amount: number, note?: string) => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        supplierDebts: prev.supplierDebts.map((d) => {
          if (d.id !== debtId) return d;
          const remaining = Math.max(0, d.totalAmount - d.paidAmount);
          const safeAmt = Math.min(remaining, Math.max(0, Number(amount) || 0));
          if (safeAmt <= 0) return d;
          return {
            ...d,
            paidAmount: d.paidAmount + safeAmt,
            payments: [
              {
                id: generateId('spay'),
                amount: safeAmt,
                date: nowIso,
                note: note?.trim() || undefined,
              },
              ...d.payments,
            ],
          };
        }),
      }));
    };

    const deleteSupplierDebt = (id: string) => {
      setState((prev) => ({
        ...prev,
        supplierDebts: prev.supplierDebts.filter((d) => d.id !== id),
      }));
    };

    const restoreBackup = (backupState: ShopState) => {
      setState(backupState);
    };

    const resetSampleData = () => {
      const fresh = createSampleShopState();
      setState((prev) => ({
        ...fresh,
        settings: {
          ...fresh.settings,
          language: prev.settings.language,
          theme: prev.settings.theme,
        },
      }));
    };

    return {
      state,
      lang,
      theme,
      t,
      toggleLanguage,
      toggleTheme,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      recordSale,
      deleteSale,
      addExpense,
      updateExpense,
      deleteExpense,
      addCustomerDebt,
      updateCustomerDebt,
      recordCustomerPayment,
      deleteCustomerDebt,
      addSupplierDebt,
      updateSupplierDebt,
      recordSupplierPayment,
      deleteSupplierDebt,
      restoreBackup,
      resetSampleData,
    };
  }, [state, lang, theme, t]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error('useShop must be used within ShopProvider');
  }
  return ctx;
}
