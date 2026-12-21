import React, { useState } from 'react';
import { Printer, CheckCircle2, Download, Copy, Check } from 'lucide-react';
import { CafeSettings, MenuItem, ModifierGroup, CompletedOrder } from '../types';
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
  onRestoreBackup: (payload: CafeBackupPayload, mode: RestoreMode) => void;
  onUpdateSettings: (next: CafeSettings) => void;
  onPrintTestReceipt: () => void;
}

export const PrinterAndStoreSetupView: React.FC<PrinterAndStoreSetupViewProps> = ({
  settings,
  menuItems,
  categories,
  modifierGroups,
  orders,
  nextOrderNumber,
  onRestoreBackup,
  onUpdateSettings,
  onPrintTestReceipt,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);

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
    <div className="max-w-[1100px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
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
