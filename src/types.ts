export type Language = 'ar' | 'en';
export type Theme = 'light' | 'dark';

export type PageId =
  | 'dashboard'
  | 'products'
  | 'sales'
  | 'inventory'
  | 'expenses'
  | 'customer-debts'
  | 'supplier-debts'
  | 'reports';

export type ExpenseCategory =
  | 'rent'
  | 'utilities'
  | 'salaries'
  | 'transport'
  | 'supplies'
  | 'maintenance'
  | 'other';

export type PaymentMethod = 'cash' | 'partial' | 'credit';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  costPrice: number; // IQD
  sellPrice: number; // IQD
  quantity: number;
  minStock: number;
  unit: string;
  updatedAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number; // IQD
  costPrice: number; // IQD
  total: number; // IQD
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  date: string; // ISO string
  customerName: string;
  customerPhone?: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  remainingDebt: number;
  profit: number;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number; // IQD
  date: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface DebtPayment {
  id: string;
  amount: number;
  date: string; // ISO string
  note?: string;
}

export interface CustomerDebt {
  id: string;
  customerName: string;
  phone: string;
  description: string;
  totalAmount: number; // IQD
  paidAmount: number; // IQD
  dueDate: string; // YYYY-MM-DD
  createdAt: string;
  saleId?: string;
  payments: DebtPayment[];
}

export interface SupplierDebt {
  id: string;
  supplierName: string;
  phone: string;
  invoiceRef: string;
  description: string;
  totalAmount: number; // IQD
  paidAmount: number; // IQD
  dueDate: string; // YYYY-MM-DD
  createdAt: string;
  payments: DebtPayment[];
}

export interface ShopSettings {
  shopName: string;
  language: Language;
  theme: Theme;
}

export interface ShopState {
  settings: ShopSettings;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  customerDebts: CustomerDebt[];
  supplierDebts: SupplierDebt[];
}
