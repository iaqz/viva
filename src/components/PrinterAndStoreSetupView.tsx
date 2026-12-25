import React, { useState, useEffect } from 'react';
import {
  Printer,
  CheckCircle2,
  Download,
  Copy,
  Check,
  Lock,
  Link2,
  RefreshCw,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { CafeSettings, MenuItem, ModifierGroup, CompletedOrder } from '../types';
import { isValidSheetSyncUrl, APPS_SCRIPT_TEMPLATE } from '../utils/sheetWebhook';
import { PWAInstallButton } from './PWAInstallButton';
import {
  BackupRestoreControls,
  CafeBackupPayload,
  RestoreMode,
} from './BackupRestoreControls';

interface PrinterAndStoreSetupViewProps {
  settings: CafeSettings;
  menuItems: MenuItem[];
  categories: string[];
  modifierGroups: ModifierGroup[];
  orders: CompletedOrder[];
  nextOrderNumber: number;
  isSyncing: boolean;
  syncError: string | null;
  syncSuccess: string | null;
  onSyncNow: () => Promise<void>;
  onRestoreBackup: (payload: CafeBackupPayload, mode: RestoreMode) => void;
  onUpdateSettings: (next: CafeSettings) => void;
  onPrintTestReceipt: () => void;
  onLockRegister?: () => void;
}

export const PrinterAndStoreSetupView: React.FC<PrinterAndStoreSetupViewProps> = ({
  settings,
  menuItems,
  categories,
  modifierGroups,
  orders,
  nextOrderNumber,
  isSyncing,
  syncError,
  syncSuccess,
  onSyncNow,
  onRestoreBackup,
  onUpdateSettings,
  onPrintTestReceipt,
  onLockRegister,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptHelp, setShowScriptHelp] = useState(false);
  const [pinDraft, setPinDraft] = useState(settings.pinCode || '');
  const [pinNotice, setPinNotice] = useState<string | null>(null);

  useEffect(() => {
    setPinDraft(settings.pinCode || '');
  }, [settings.pinCode]);

  const pinEnabled = Boolean(settings.pinLockEnabled && /^\d{4}$/.test(settings.pinCode || ''));
  const hasSavedPin = /^\d{4}$/.test(settings.pinCode || '');
  const hasValidUrl = isValidSheetSyncUrl(settings.sheetSyncUrl);
  const pendingCount = orders.filter((o) => !o.syncedToSheets).length;

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) {
      setPinNotice('PIN must be exactly 4 digits.');
      return;
    }
    onUpdateSettings({
      ...settings,
      pinCode: pinDraft,
      pinLockEnabled: true,
    });
    setPinNotice('PIN saved and lock enabled.');
    window.setTimeout(() => setPinNotice(null), 2500);
  };

  const handleTogglePinLock = () => {
    if (pinEnabled) {
      onUpdateSettings({ ...settings, pinLockEnabled: false });
      setPinNotice('PIN lock disabled.');
      window.setTimeout(() => setPinNotice(null), 2500);
    } else {
      const nextCode = hasSavedPin ? settings.pinCode! : '1234';
      onUpdateSettings({
        ...settings,
        pinCode: nextCode,
        pinLockEnabled: true,
      });
      setPinDraft(nextCode);
      setPinNotice(
        hasSavedPin
          ? 'PIN lock enabled.'
          : 'PIN lock enabled with default PIN 1234.'
      );
      window.setTimeout(() => setPinNotice(null), 3000);
    }
  };

  const handleRemovePin = () => {
    onUpdateSettings({
      ...settings,
      pinLockEnabled: false,
      pinCode: '',
    });
    setPinDraft('');
    setPinNotice('PIN removed completely.');
    window.setTimeout(() => setPinNotice(null), 2500);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      setCopiedScript(false);
    }
  };

  const currentAppUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'http://localhost:3000/';

  const edgeCommand = `msedge.exe --kiosk-printing --app="${currentAppUrl}"`;

  const handleDownloadWindowsLauncher = () => {
    const batLines = [
      '@echo off',
      'set "APP_URL=' + currentAppUrl + '"',
      'set "CHROME_X64=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
      'set "CHROME_X86=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
      'set "EDGE_X64=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
      'set "EDGE_X86=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
      '',
      'if exist "%CHROME_X64%" (',
      '  start "" "%CHROME_X64%" --kiosk-printing --app="%APP_URL%"',
      '  exit /b',
      ')',
      'if exist "%CHROME_X86%" (',
      '  start "" "%CHROME_X86%" --kiosk-printing --app="%APP_URL%"',
      '  exit /b',
      ')',
      'if exist "%EDGE_X64%" (',
      '  start "" "%EDGE_X64%" --kiosk-printing --app="%APP_URL%"',
      '  exit /b',
      ')',
      'if exist "%EDGE_X86%" (',
      '  start "" "%EDGE_X86%" --kiosk-printing --app="%APP_URL%"',
      '  exit /b',
      ')',
      'echo Could not find Chrome or Microsoft Edge automatically.',
      'echo Run manually: msedge.exe --kiosk-printing --app="%APP_URL%"',
      'pause',
    ].join('\r\n');

    const blob = new Blob([batLines], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Start-Cafe-POS-AutoPrint.bat';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(edgeCommand);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2500);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-12">
        <h1 className="text-xl font-bold text-zinc-900">Options</h1>
        <p className="text-xs text-zinc-500 mt-1">
          Receipt &amp; printer setup, Google Sheet sync URL, optional PIN lock, backups, and standalone app install.
        </p>
      </div>

      {/* Left: Store & Receipt Header Configuration */}
      <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">
            Cafe Receipt Header & Tax Settings
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Customize the store details printed at the top and bottom of every thermal receipt.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Cafe / Store Name
            </label>
            <input
              type="text"
              value={settings.cafeName}
              onChange={(e) =>
                onUpdateSettings({ ...settings, cafeName: e.target.value })
              }
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Address / Counter Line
              </label>
              <input
                type="text"
                value={settings.cafeAddress}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, cafeAddress: e.target.value })
                }
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={settings.cafePhone}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, cafePhone: e.target.value })
                }
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Sales Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="30"
                value={settings.taxRatePercent}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateSettings({
                    ...settings,
                    taxRatePercent: isNaN(val) ? 0 : val,
                  });
                }}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono tabular-nums text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Auto-Sync Orders to Google Sheets
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    autoSyncOnCheckout: !settings.autoSyncOnCheckout,
                  })
                }
                className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-between transition-colors ${
                  settings.autoSyncOnCheckout
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900'
                    : 'border-zinc-300 bg-zinc-100 text-zinc-600'
                }`}
              >
                <span>
                  {settings.autoSyncOnCheckout ? 'Enabled on Checkout' : 'Manual Sync Only'}
                </span>
                <CheckCircle2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Receipt Footer Message (Wi-Fi / Thank You Note)
            </label>
            <input
              type="text"
              value={settings.receiptFooter}
              onChange={(e) =>
                onUpdateSettings({ ...settings, receiptFooter: e.target.value })
              }
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Right: Thermal Mini Printer Calibration */}
      <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">
            Mini Thermal Printer Calibration
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Select your thermal paper roll width for zero-margin receipt printing.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {(['58mm', '80mm'] as const).map((width) => {
            const active = settings.paperWidth === width;
            return (
              <button
                key={width}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, paperWidth: width })}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  active
                    ? 'border-amber-700 bg-amber-50/70 text-zinc-900'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                }`}
              >
                <div className="font-mono font-bold text-base">{width} Roll</div>
                <div className="text-xs text-zinc-500 mt-1">
                  {width === '58mm'
                    ? 'Compact handheld & Bluetooth mini printers'
                    : 'Standard countertop USB/LAN thermal printers'}
                </div>
              </button>
            );
          })}
        </div>

        <div className="bg-[#FAF8F5] border border-zinc-200 rounded-lg p-4 text-xs text-zinc-600 space-y-1.5">
          <div className="font-semibold text-zinc-900">
            Thermal Printer Setup (First Time):
          </div>
          <div>1. Set your USB/Bluetooth Thermal Printer as the <strong>Windows default printer</strong>.</div>
          <div>2. In printer preferences, set Margins to &ldquo;None&rdquo; and Scale to 100%.</div>
        </div>

        <button
          type="button"
          onClick={onPrintTestReceipt}
          className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
        >
          <Printer className="w-4 h-4" />
          <span>Print Test Receipt ({settings.paperWidth})</span>
        </button>
      </div>

      {/* Full-Width: Skip Windows Print Window (Auto-Print Launcher) */}
      <div className="lg:col-span-12 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-bold text-zinc-900">
              Skip the Windows Print Window (True Auto-Print)
            </h2>
            <p className="text-xs text-zinc-500 leading-relaxed">
              For security, Windows browsers always show the print popup in normal tabs. Download and open this launcher once on your Windows cashier PC—it opens this POS in its own app window with <span className="font-mono font-semibold text-zinc-800">--kiosk-printing</span> so pressing <strong>Complete &amp; Print</strong> prints immediately to your default printer with zero popup.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadWindowsLauncher}
              className="px-4 py-2.5 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Download Windows Launcher (.bat)</span>
            </button>
            <button
              type="button"
              onClick={handleCopyCommand}
              className="px-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-semibold hover:bg-zinc-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {copiedCmd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Command</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] px-3.5 py-2.5 font-mono text-[11px] text-zinc-700 overflow-x-auto">
          {edgeCommand}
        </div>
      </div>

      {/* Full-Width: PIN Lock & Google Sheet Sync URL Settings */}
      <div className="lg:col-span-12 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Optional 4-Digit PIN Lock */}
          <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Optional 4-Digit PIN Lock</span>
                </div>
                <p className="text-xs text-zinc-500">
                  Turn on to lock this register with a 4-digit PIN, disable it anytime, or remove the PIN completely.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTogglePinLock}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  pinEnabled
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {pinEnabled ? 'Enabled (Disable)' : 'Disabled (Enable)'}
              </button>
            </div>

            <form onSubmit={handleSavePin} className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPinDraft(digits);
                  setPinNotice(null);
                }}
                placeholder="1234"
                aria-label="4-digit PIN code"
                className="w-24 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-mono font-bold tracking-widest text-center text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={pinDraft.length !== 4}
                className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                {hasSavedPin ? 'Update PIN' : 'Set & Enable'}
              </button>
              {pinEnabled && onLockRegister && (
                <button
                  type="button"
                  onClick={onLockRegister}
                  className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-semibold hover:bg-zinc-100 transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Now</span>
                </button>
              )}
              {(pinEnabled || hasSavedPin) && (
                <button
                  type="button"
                  onClick={handleRemovePin}
                  className="px-3 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove PIN</span>
                </button>
              )}
            </form>

            {pinNotice && (
              <p
                className={`text-xs font-medium ${
                  pinNotice.includes('must') ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {pinNotice}
              </p>
            )}
          </div>

          {/* Google Sheet Sync URL (Active Automatic Sync) */}
          <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <label
                  htmlFor="google-sheet-sync-url"
                  className="flex items-center gap-2 text-sm font-bold text-zinc-900"
                >
                  <Link2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Google Sheet Sync URL</span>
                </label>
                <p className="text-xs text-zinc-500">
                  Every completed order automatically posts to this Google Apps Script Web App URL (no Google login needed).
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="google-sheet-sync-url"
                type="url"
                value={settings.sheetSyncUrl || ''}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sheetSyncUrl: e.target.value })
                }
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
              />
              <button
                type="button"
                disabled={!hasValidUrl || isSyncing}
                onClick={onSyncNow}
                className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? 'Syncing...'
                    : pendingCount > 0
                    ? `Sync ${pendingCount} Now`
                    : 'Sync Now'}
                </span>
              </button>
            </div>

            {syncError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span className="break-words min-w-0">{syncError}</span>
              </div>
            )}

            {syncSuccess && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{syncSuccess}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-zinc-500">
              <span>
                {!hasValidUrl
                  ? 'Paste your https:// Web App URL to enable automatic Google Sheet sync.'
                  : pendingCount > 0
                  ? `${pendingCount} order(s) waiting to sync`
                  : orders.length === 0
                  ? 'Sync URL ready · Waiting for next completed order'
                  : 'All completed orders synced to Google Sheet'}
              </span>
              <button
                type="button"
                onClick={() => setShowScriptHelp((prev) => !prev)}
                className="text-amber-800 font-semibold hover:underline"
              >
                {showScriptHelp ? 'Hide Apps Script' : 'Need Apps Script code?'}
              </button>
            </div>

            {showScriptHelp && (
              <div className="rounded-lg border border-zinc-200 bg-white p-3 space-y-2 text-[11px] text-zinc-600">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-900">
                    Sheet → Extensions → Apps Script → Deploy as Web App (Anyone)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="px-2.5 py-1 rounded border border-zinc-300 bg-[#FAF8F5] hover:bg-zinc-100 text-zinc-800 font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Script</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-40 overflow-auto rounded bg-zinc-900 p-2.5 text-[10px] text-zinc-100 font-mono leading-relaxed">
                  {APPS_SCRIPT_TEMPLATE}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width: Backup & Restore Menu Data */}
      <BackupRestoreControls
        variant="card"
        menuItems={menuItems}
        categories={categories}
        modifierGroups={modifierGroups}
        orders={orders}
        settings={settings}
        nextOrderNumber={nextOrderNumber}
        onRestoreBackup={onRestoreBackup}
      />

      {/* Bottom: Install as Standalone App */}
      <div className="lg:col-span-12 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-zinc-900">
            Install as Standalone App
          </h2>
          <p className="text-xs text-zinc-500 max-w-2xl">
            Add this register to your desktop, tablet, or phone home screen so it launches in its own app window and keeps working offline.
          </p>
        </div>
        <div className="sm:w-64 shrink-0">
          <PWAInstallButton variant="card" />
        </div>
      </div>
    </div>
  );
};
