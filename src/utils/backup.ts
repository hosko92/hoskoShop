import type {
  CustomerDebt,
  DebtPayment,
  Expense,
  ExpenseCategory,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  ShopSettings,
  ShopState,
  SupplierDebt,
} from '../types';

export interface BackupEnvelope {
  app: 'hoskoShop';
  version: number;
  exportedAt: string;
  data: ShopState;
}

export interface BackupSummary {
  productsCount: number;
  salesCount: number;
  expensesCount: number;
  customerDebtsCount: number;
  supplierDebtsCount: number;
  paymentsCount: number;
  exportedAt?: string;
}

export type BackupParseError =
  | 'invalidJson'
  | 'invalidStructure'
  | 'invalidData';

export type BackupParseResult =
  | { ok: true; state: ShopState; summary: BackupSummary }
  | { ok: false; error: BackupParseError };

const VALID_EXPENSE_CATEGORIES: Set<string> = new Set<ExpenseCategory>([
  'rent',
  'utilities',
  'salaries',
  'transport',
  'supplies',
  'maintenance',
  'other',
]);

const VALID_PAYMENT_METHODS: Set<string> = new Set<PaymentMethod>([
  'cash',
  'partial',
  'credit',
]);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isNonNegativeNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function isOptionalString(val: unknown): val is string | undefined {
  return val === undefined || typeof val === 'string';
}

function isValidProduct(item: unknown): item is Product {
  if (!isPlainObject(item)) return false;
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.name) &&
    typeof item.sku === 'string' &&
    typeof item.category === 'string' &&
    isNonNegativeNumber(item.costPrice) &&
    isNonNegativeNumber(item.sellPrice) &&
    isNonNegativeNumber(item.quantity) &&
    isNonNegativeNumber(item.minStock) &&
    typeof item.unit === 'string' &&
    typeof item.updatedAt === 'string'
  );
}

function isValidSaleItem(item: unknown): item is SaleItem {
  if (!isPlainObject(item)) return false;
  return (
    isNonEmptyString(item.productId) &&
    isNonEmptyString(item.productName) &&
    isFiniteNumber(item.quantity) &&
    item.quantity > 0 &&
    isNonNegativeNumber(item.unitPrice) &&
    isNonNegativeNumber(item.costPrice) &&
    isNonNegativeNumber(item.total)
  );
}

function isValidSale(item: unknown): item is Sale {
  if (!isPlainObject(item)) return false;
  if (!Array.isArray(item.items) || item.items.length === 0) return false;
  if (!item.items.every(isValidSaleItem)) return false;
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.invoiceNumber) &&
    isNonEmptyString(item.date) &&
    typeof item.customerName === 'string' &&
    isOptionalString(item.customerPhone) &&
    isNonNegativeNumber(item.subtotal) &&
    isNonNegativeNumber(item.discount) &&
    isNonNegativeNumber(item.total) &&
    isNonNegativeNumber(item.paidAmount) &&
    isNonNegativeNumber(item.remainingDebt) &&
    isFiniteNumber(item.profit) &&
    typeof item.paymentMethod === 'string' &&
    VALID_PAYMENT_METHODS.has(item.paymentMethod) &&
    isOptionalString(item.notes)
  );
}

function isValidExpense(item: unknown): item is Expense {
  if (!isPlainObject(item)) return false;
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.title) &&
    typeof item.category === 'string' &&
    VALID_EXPENSE_CATEGORIES.has(item.category) &&
    isNonNegativeNumber(item.amount) &&
    isNonEmptyString(item.date) &&
    isOptionalString(item.notes) &&
    typeof item.createdAt === 'string'
  );
}

function isValidDebtPayment(item: unknown): item is DebtPayment {
  if (!isPlainObject(item)) return false;
  return (
    isNonEmptyString(item.id) &&
    isNonNegativeNumber(item.amount) &&
    isNonEmptyString(item.date) &&
    isOptionalString(item.note)
  );
}

function isValidCustomerDebt(item: unknown): item is CustomerDebt {
  if (!isPlainObject(item)) return false;
  if (!Array.isArray(item.payments) || !item.payments.every(isValidDebtPayment)) {
    return false;
  }
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.customerName) &&
    typeof item.phone === 'string' &&
    typeof item.description === 'string' &&
    isNonNegativeNumber(item.totalAmount) &&
    isNonNegativeNumber(item.paidAmount) &&
    typeof item.dueDate === 'string' &&
    typeof item.createdAt === 'string' &&
    isOptionalString(item.saleId)
  );
}

function isValidSupplierDebt(item: unknown): item is SupplierDebt {
  if (!isPlainObject(item)) return false;
  if (!Array.isArray(item.payments) || !item.payments.every(isValidDebtPayment)) {
    return false;
  }
  return (
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.supplierName) &&
    typeof item.phone === 'string' &&
    typeof item.invoiceRef === 'string' &&
    typeof item.description === 'string' &&
    isNonNegativeNumber(item.totalAmount) &&
    isNonNegativeNumber(item.paidAmount) &&
    typeof item.dueDate === 'string' &&
    typeof item.createdAt === 'string'
  );
}

export function createBackupPayload(state: ShopState): BackupEnvelope {
  return {
    app: 'hoskoShop',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

export function downloadBackupJson(state: ShopState): void {
  const payload = createBackupPayload(state);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const filename = `hoskoshop-backup-${y}-${m}-${d}.json`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Delay revocation slightly for mobile/Android browser compatibility
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export function validateAndParseBackup(
  rawText: string,
  fallbackSettings: ShopSettings
): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'invalidStructure' };
  }

  let exportedAt: string | undefined;
  let candidate: Record<string, unknown>;

  if ('data' in parsed && isPlainObject(parsed.data)) {
    if (typeof parsed.app === 'string' && parsed.app !== 'hoskoShop') {
      return { ok: false, error: 'invalidStructure' };
    }
    if (typeof parsed.exportedAt === 'string') {
      exportedAt = parsed.exportedAt;
    }
    candidate = parsed.data;
  } else {
    candidate = parsed;
  }

  if (
    !Array.isArray(candidate.products) ||
    !Array.isArray(candidate.sales) ||
    !Array.isArray(candidate.expenses) ||
    !Array.isArray(candidate.customerDebts) ||
    !Array.isArray(candidate.supplierDebts)
  ) {
    return { ok: false, error: 'invalidStructure' };
  }

  if (
    !candidate.products.every(isValidProduct) ||
    !candidate.sales.every(isValidSale) ||
    !candidate.expenses.every(isValidExpense) ||
    !candidate.customerDebts.every(isValidCustomerDebt) ||
    !candidate.supplierDebts.every(isValidSupplierDebt)
  ) {
    return { ok: false, error: 'invalidData' };
  }

  const rawSettings = isPlainObject(candidate.settings) ? candidate.settings : {};
  const settings: ShopSettings = {
    shopName:
      typeof rawSettings.shopName === 'string' && rawSettings.shopName.trim()
        ? rawSettings.shopName.trim()
        : fallbackSettings.shopName,
    language:
      rawSettings.language === 'ar' || rawSettings.language === 'en'
        ? rawSettings.language
        : fallbackSettings.language,
    theme:
      rawSettings.theme === 'light' || rawSettings.theme === 'dark'
        ? rawSettings.theme
        : fallbackSettings.theme,
  };

  const nextState: ShopState = {
    settings,
    products: candidate.products,
    sales: candidate.sales,
    expenses: candidate.expenses,
    customerDebts: candidate.customerDebts,
    supplierDebts: candidate.supplierDebts,
  };

  const paymentsCount =
    nextState.customerDebts.reduce((sum, d) => sum + d.payments.length, 0) +
    nextState.supplierDebts.reduce((sum, d) => sum + d.payments.length, 0);

  return {
    ok: true,
    state: nextState,
    summary: {
      productsCount: nextState.products.length,
      salesCount: nextState.sales.length,
      expensesCount: nextState.expenses.length,
      customerDebtsCount: nextState.customerDebts.length,
      supplierDebtsCount: nextState.supplierDebts.length,
      paymentsCount,
      exportedAt,
    },
  };
}
