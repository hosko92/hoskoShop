import { useEffect, useRef, useState } from 'react';
import { ShopProvider, useShop } from './context/ShopContext';
import {
  BackupConfirmModal,
  BackupErrorModal,
  BackupToast,
} from './components/BackupDialogs';
import { DashboardView } from './components/DashboardView';
import { DebtsView } from './components/DebtsView';
import { ExpensesView } from './components/ExpensesView';
import { InventoryView } from './components/InventoryView';
import { Layout } from './components/Layout';
import { ProductsView } from './components/ProductsView';
import { ReportsView } from './components/ReportsView';
import { SalesView } from './components/SalesView';
import type { PageId, ShopState } from './types';
import {
  downloadBackupJson,
  validateAndParseBackup,
  type BackupParseError,
  type BackupSummary,
} from './utils/backup';

function ShopAppContent() {
  const { state, t, restoreBackup } = useShop();
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [newSaleToken, setNewSaleToken] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    state: ShopState;
    summary: BackupSummary;
  } | null>(null);
  const [importError, setImportError] = useState<BackupParseError | 'readFailed' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleQuickSale = () => {
    setActivePage('sales');
    setNewSaleToken((n) => n + 1);
  };

  const handleExportBackup = () => {
    downloadBackupJson(state);
    setToastMessage(t.backup.exportSuccess);
  };

  const handleTriggerImport = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = validateAndParseBackup(text, state.settings);
      if (result.ok) {
        setPendingRestore({ state: result.state, summary: result.summary });
      } else {
        setImportError(result.error);
      }
    };
    reader.onerror = () => {
      setImportError('readFailed');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    restoreBackup(pendingRestore.state);
    setPendingRestore(null);
    setToastMessage(t.backup.restoreSuccess);
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileSelected}
        className="hidden"
        aria-hidden="true"
      />

      <Layout
        activePage={activePage}
        onNavigate={setActivePage}
        onQuickSale={handleQuickSale}
        onExportBackup={handleExportBackup}
        onImportBackup={handleTriggerImport}
      >
        {activePage === 'dashboard' && (
          <DashboardView
            onNavigate={setActivePage}
            onQuickSale={handleQuickSale}
            onExportBackup={handleExportBackup}
            onImportBackup={handleTriggerImport}
          />
        )}
        {activePage === 'products' && <ProductsView />}
        {activePage === 'sales' && <SalesView focusNewSaleToken={newSaleToken} />}
        {activePage === 'inventory' && <InventoryView />}
        {activePage === 'expenses' && <ExpensesView />}
        {activePage === 'customer-debts' && <DebtsView mode="customer" />}
        {activePage === 'supplier-debts' && <DebtsView mode="supplier" />}
        {activePage === 'reports' && <ReportsView />}
      </Layout>

      <BackupConfirmModal
        open={Boolean(pendingRestore)}
        summary={pendingRestore?.summary ?? null}
        onClose={() => setPendingRestore(null)}
        onConfirm={handleConfirmRestore}
      />

      <BackupErrorModal error={importError} onClose={() => setImportError(null)} />

      <BackupToast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </>
  );
}

export default function App() {
  return (
    <ShopProvider>
      <ShopAppContent />
    </ShopProvider>
  );
}
