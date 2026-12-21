import React, { useRef, useState } from 'react';
import { Download, Upload, X, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { MenuItem, ModifierGroup, CompletedOrder, CafeSettings } from '../types';

export interface CafeBackupPayload {
  format: 'roastery-counter-pos-backup';
  version: 1;
  exportedAt: string;
  menuItems: MenuItem[];
  categories: string[];
  modifierGroups: ModifierGroup[];
  orders: CompletedOrder[];
  settings: CafeSettings;
  nextOrderNumber: number;
}

export type RestoreMode = 'menu-only' | 'full';

interface BackupRestoreControlsProps {
  variant?: 'bar' | 'card';
  menuItems: MenuItem[];
  categories: string[];
  modifierGroups: ModifierGroup[];
  orders: CompletedOrder[];
  settings: CafeSettings;
  nextOrderNumber: number;
  onRestoreBackup: (payload: CafeBackupPayload, mode: RestoreMode) => void;
}

function isValidBackup(raw: unknown): raw is CafeBackupPayload {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.menuItems)) return false;
  if (!Array.isArray(obj.categories)) return false;
  if (!Array.isArray(obj.modifierGroups)) return false;
  return true;
}

export const BackupRestoreControls: React.FC<BackupRestoreControlsProps> = ({
  variant = 'bar',
  menuItems,
  categories,
  modifierGroups,
  orders,
  settings,
  nextOrderNumber,
  onRestoreBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<CafeBackupPayload | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const handleDownloadBackup = () => {
    setStatusError(null);
    const payload: CafeBackupPayload = {
      format: 'roastery-counter-pos-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      menuItems,
      categories,
      modifierGroups,
      orders,
      settings,
      nextOrderNumber,
    };

    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeName = (settings.cafeName || 'cafe-pos')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `${safeName}-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setStatusSuccess(
      `Backup downloaded (${menuItems.length} items, ${categories.length} sections, ${modifierGroups.length} modifier groups).`
    );
    window.setTimeout(() => setStatusSuccess(null), 4000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatusError(null);
    setStatusSuccess(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!isValidBackup(parsed)) {
          setStatusError(
            'This file is not a valid Cafe POS backup JSON file. Nothing was changed.'
          );
          return;
        }
        const normalized: CafeBackupPayload = {
          format: 'roastery-counter-pos-backup',
          version: 1,
          exportedAt:
            typeof parsed.exportedAt === 'string'
              ? parsed.exportedAt
              : new Date().toISOString(),
          menuItems: parsed.menuItems,
          categories: parsed.categories,
          modifierGroups: parsed.modifierGroups,
          orders: Array.isArray(parsed.orders) ? parsed.orders : orders,
          settings:
            parsed.settings && typeof parsed.settings === 'object'
              ? { ...settings, ...parsed.settings }
              : settings,
          nextOrderNumber:
            typeof parsed.nextOrderNumber === 'number' && parsed.nextOrderNumber > 0
              ? parsed.nextOrderNumber
              : nextOrderNumber,
        };
        setPendingBackup(normalized);
      } catch {
        setStatusError(
          'Could not read the backup file. Make sure it is a valid .json backup.'
        );
      }
    };
    reader.onerror = () => {
      setStatusError('Failed to read the selected file. Nothing was changed.');
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = (mode: RestoreMode) => {
    if (!pendingBackup) return;
    onRestoreBackup(pendingBackup, mode);
    setStatusSuccess(
      mode === 'menu-only'
        ? `Restored ${pendingBackup.menuItems.length} menu items, ${pendingBackup.categories.length} sections, and ${pendingBackup.modifierGroups.length} modifier groups.`
        : `Full backup restored (${pendingBackup.menuItems.length} items, ${pendingBackup.orders.length} orders).`
    );
    setPendingBackup(null);
    window.setTimeout(() => setStatusSuccess(null), 5000);
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      {variant === 'bar' ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="px-3.5 py-2 rounded-lg border border-zinc-300 bg-white text-xs font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Backup Menu</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg border border-zinc-300 bg-white text-xs font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-amber-700" />
            <span>Restore Backup</span>
          </button>
        </div>
      ) : (
        <div className="lg:col-span-12 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                <h2 className="text-lg font-bold text-zinc-900">
                  Backup &amp; Restore Menu Data
                </h2>
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Download a single <span className="font-mono font-semibold text-zinc-700">.json</span> backup file containing your menu items ({menuItems.length}), sections ({categories.length}), modifier groups ({modifierGroups.length}), orders ({orders.length}), and store settings. Restore everything—or just your menu—in seconds anytime.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Download Backup (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-xs font-semibold hover:bg-zinc-50 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                <span>Restore From Backup</span>
              </button>
            </div>
          </div>

          {statusError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{statusError}</span>
            </div>
          )}

          {statusSuccess && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusSuccess}</span>
            </div>
          )}
        </div>
      )}

      {/* Inline error/success toast notice when using compact bar variant */}
      {variant === 'bar' && (statusError || statusSuccess) && (
        <div
          className={`fixed bottom-4 left-4 z-50 max-w-sm rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-md flex items-center gap-2 ${
            statusError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {statusError ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{statusError || statusSuccess}</span>
        </div>
      )}

      {/* Safe Restore Confirmation Modal */}
      {pendingBackup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  Restore From Backup?
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Backup saved on{' '}
                  {new Date(pendingBackup.exportedAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100"
                aria-label="Cancel restore"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-3.5 grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <span className="text-zinc-500 block">Menu Items</span>
                <span className="font-mono font-bold text-zinc-900 text-sm">
                  {pendingBackup.menuItems.length}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Sections</span>
                <span className="font-mono font-bold text-zinc-900 text-sm">
                  {pendingBackup.categories.length}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Modifier Groups</span>
                <span className="font-mono font-bold text-zinc-900 text-sm">
                  {pendingBackup.modifierGroups.length}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Orders</span>
                <span className="font-mono font-bold text-zinc-900 text-sm">
                  {pendingBackup.orders.length}
                </span>
              </div>
            </div>

            <p className="text-xs text-zinc-600 leading-relaxed">
              Choose whether to restore only your menu, sections, and modifiers (keeping your current orders and store settings) or restore the complete backup.
            </p>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => handleConfirmRestore('menu-only')}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors"
              >
                Restore Menu, Sections &amp; Modifiers Only
              </button>
              <button
                type="button"
                onClick={() => handleConfirmRestore('full')}
                className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors"
              >
                Restore Full Backup (Menu + Orders + Settings)
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="w-full py-2 px-4 rounded-lg border border-zinc-300 bg-white text-zinc-700 text-xs font-medium hover:bg-zinc-100 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
