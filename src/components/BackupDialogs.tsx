import React from 'react';
import { AlertTriangle, CheckCircle2, FileWarning, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import type { BackupParseError, BackupSummary } from '../utils/backup';
import { formatDateTime } from '../utils/format';
import { Modal } from './ui/Modal';

interface BackupConfirmModalProps {
  open: boolean;
  summary: BackupSummary | null;
  onClose: () => void;
  onConfirm: () => void;
}

export const BackupConfirmModal: React.FC<BackupConfirmModalProps> = ({
  open,
  summary,
  onClose,
  onConfirm,
}) => {
  const { lang, t } = useShop();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.backup.confirmTitle}
      maxWidthClass="max-w-lg"
    >
      {summary && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm leading-relaxed text-amber-900 dark:text-amber-200">
              {t.backup.confirmWarning}
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {t.backup.summaryTitle}
              </span>
              {summary.exportedAt && (
                <span className="font-mono-num">
                  {t.backup.exportedAt}: {formatDateTime(summary.exportedAt, lang)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="block text-slate-500 dark:text-slate-400">{t.nav.products}</span>
                <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                  {summary.productsCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="block text-slate-500 dark:text-slate-400">{t.nav.sales}</span>
                <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                  {summary.salesCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="block text-slate-500 dark:text-slate-400">{t.nav.expenses}</span>
                <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                  {summary.expensesCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="block text-slate-500 dark:text-slate-400">
                  {t.nav.customerDebts}
                </span>
                <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                  {summary.customerDebtsCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="block text-slate-500 dark:text-slate-400">
                  {t.nav.supplierDebts}
                </span>
                <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                  {summary.supplierDebtsCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <span className="block text-slate-500 dark:text-slate-400">
                  {t.backup.paymentsLabel}
                </span>
                <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                  {summary.paymentsCount}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
            >
              {t.backup.confirmRestore}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

interface BackupErrorModalProps {
  error: BackupParseError | 'readFailed' | null;
  onClose: () => void;
}

export const BackupErrorModal: React.FC<BackupErrorModalProps> = ({ error, onClose }) => {
  const { t } = useShop();

  return (
    <Modal
      open={Boolean(error)}
      onClose={onClose}
      title={t.backup.errorTitle}
      maxWidthClass="max-w-md"
    >
      {error && (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <FileWarning className="w-5 h-5" />
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed pt-1">
              {t.backup.errors[error]}
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium"
            >
              {t.actions.close}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

interface BackupToastProps {
  message: string | null;
  onDismiss: () => void;
}

export const BackupToast: React.FC<BackupToastProps> = ({ message, onDismiss }) => {
  if (!message) return null;

  return (
    <div className="fixed bottom-18 lg:bottom-6 start-4 end-4 sm:start-auto sm:end-6 z-50 max-w-sm ms-auto">
      <div className="p-3.5 rounded-xl bg-emerald-700 text-white shadow-lg flex items-center justify-between gap-3 text-xs sm:text-sm font-medium">
        <span className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
          <span>{message}</span>
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="p-1 rounded-lg hover:bg-emerald-600 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
