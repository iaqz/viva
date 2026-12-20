import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Plus,
  Link2,
  Trash2,
  Download,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CompletedOrder, CafeSettings } from '../types';
import { formatIQD } from '../data/defaultMenu';
import {
  formatOrderItemsSummary,
  extractSpreadsheetId,
  downloadOrdersCSV,
} from '../services/googleSheets';

interface IncomeAndSheetsViewProps {
  orders: CompletedOrder[];
  settings: CafeSettings;
  user: User | null;
  needsAuth: boolean;
  isSigningIn: boolean;
  isSyncing: boolean;
  syncError: string | null;
  syncSuccess: string | null;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onCreateNewLedgerSheet: () => Promise<void>;
  onConnectExistingSheet: (sheetIdOrUrl: string) => Promise<void>;
  onSyncOrdersToSheet: (ordersToSync: CompletedOrder[]) => Promise<void>;
  onReprintOrder: (order: CompletedOrder) => void;
  onDeleteOrder: (orderId: string) => void;
  onClearAllOrders: () => void;
}

export const IncomeAndSheetsView: React.FC<IncomeAndSheetsViewProps> = ({
  orders,
  settings,
  user,
  needsAuth,
  isSigningIn,
  isSyncing,
  syncError,
  syncSuccess,
  onGoogleLogin,
  onGoogleLogout,
  onCreateNewLedgerSheet,
  onConnectExistingSheet,
  onSyncOrdersToSheet,
  onReprintOrder,
  onDeleteOrder,
  onClearAllOrders,
}) => {
  const [sheetInput, setSheetInput] = useState(settings.spreadsheetId || '');
  const [paymentFilter, setPaymentFilter] = useState<'All' | 'Cash' | 'Card'>('All');
  const [confirmSyncAllModal, setConfirmSyncAllModal] = useState(false);
  const [confirmClearModal, setConfirmClearModal] = useState(false);
  const [pendingDeleteOrderId, setPendingDeleteOrderId] = useState<string | null>(null);

  // Calculate daily metrics in IQD
  const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
  const netSubtotal = orders.reduce((sum, o) => sum + o.subtotal, 0);
  const totalTax = orders.reduce((sum, o) => sum + o.tax, 0);
  const cashRevenue = orders
    .filter((o) => o.paymentMethod === 'Cash')
    .reduce((sum, o) => sum + o.total, 0);
  const cardRevenue = orders
    .filter((o) => o.paymentMethod === 'Card')
    .reduce((sum, o) => sum + o.total, 0);
  const totalItemsSold = orders.reduce(
    (sum, o) => sum + o.items.reduce((acc, i) => acc + i.quantity, 0),
    0
  );
  const unsyncedOrders = orders.filter((o) => !o.syncedToSheets);

  // Calculate top selling items
  const itemCounts = new Map<string, { name: string; qty: number; revenue: number }>();
  orders.forEach((o) => {
    o.items.forEach((i) => {
      const existing = itemCounts.get(i.name) || { name: i.name, qty: 0, revenue: 0 };
      existing.qty += i.quantity;
      existing.revenue += i.unitPrice * i.quantity;
      itemCounts.set(i.name, existing);
    });
  });
  const topSelling = Array.from(itemCounts.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const filteredOrders =
    paymentFilter === 'All'
      ? orders
      : orders.filter((o) => o.paymentMethod === paymentFilter);

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractSpreadsheetId(sheetInput);
    if (!extracted) return;
    await onConnectExistingSheet(extracted);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      {/* Top KPI Summary Strip in IQD */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <div className="text-xs text-zinc-500">Gross Daily Income</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
            {formatIQD(totalRevenue)}
          </div>
          <div className="text-xs text-zinc-500 mt-2 font-mono tabular-nums">
            Net {formatIQD(netSubtotal)}
            {settings.taxRatePercent > 0 && ` · Tax ${formatIQD(totalTax)}`}
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <div className="text-xs text-zinc-500">Orders & Items Ringed</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
            {orders.length} Orders
          </div>
          <div className="text-xs text-zinc-500 mt-2 font-mono tabular-nums">
            {totalItemsSold} total items sold
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <div className="text-xs text-zinc-500">Cash Drawer Total</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
            {formatIQD(cashRevenue)}
          </div>
          <div className="text-xs text-zinc-500 mt-2 font-mono tabular-nums">
            {orders.filter((o) => o.paymentMethod === 'Cash').length} cash sales
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <div className="text-xs text-zinc-500">Card & Digital Total</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
            {formatIQD(cardRevenue)}
          </div>
          <div className="text-xs text-zinc-500 mt-2 font-mono tabular-nums">
            {orders.filter((o) => o.paymentMethod === 'Card').length} card sales
          </div>
        </div>
      </div>

      {/* Google Sheets Ledger Integration Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                <h2 className="text-lg font-bold text-zinc-900">
                  Google Sheets Sales & Income Ledger (IQD)
                </h2>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Logs every completed sale to your &ldquo;Order Summary&rdquo; tab and updates your daily revenue in the &ldquo;Daily Income&rdquo; tab in Iraqi Dinar.
              </p>
            </div>

            {/* Auth Status / Official Google Sign-In Button */}
            {needsAuth || !user ? (
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state"></div>
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      ></path>
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      ></path>
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      ></path>
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      ></path>
                      <path fill="none" d="M0 0h48v48H0z"></path>
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            ) : (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-zinc-600">
                  Signed in as <strong className="text-zinc-900">{user.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={onGoogleLogout}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>

          {syncError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          {syncSuccess && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncSuccess}</span>
            </div>
          )}

          {/* Create or Connect Sheet Controls */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] border border-zinc-200 rounded-lg p-4">
              <div>
                <div className="text-xs font-semibold text-zinc-900">
                  Option A: Auto-Create New Cafe Ledger Sheet (IQD)
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  Creates a Google Sheet with &ldquo;Order Summary&rdquo; and &ldquo;Daily Income&rdquo; tabs formatted for Iraqi Dinar.
                </div>
              </div>
              <button
                type="button"
                onClick={onCreateNewLedgerSheet}
                disabled={isSyncing}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{isSyncing ? 'Working...' : 'Create New Ledger Sheet'}</span>
              </button>
            </div>

            <form
              onSubmit={handleConnectSubmit}
              className="bg-[#FAF8F5] border border-zinc-200 rounded-lg p-4 space-y-2.5"
            >
              <div className="text-xs font-semibold text-zinc-900">
                Option B: Connect Existing Google Sheet URL or ID
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  placeholder="Paste Google Sheet URL or Spreadsheet ID..."
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-mono text-zinc-900 focus:border-amber-700 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSyncing || !sheetInput.trim()}
                  className="px-4 py-2 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Link Sheet</span>
                </button>
              </div>
            </form>

            {/* Active Sheet Banner & Sync Trigger */}
            {settings.spreadsheetId && (
              <div className="border border-zinc-200 rounded-lg p-4 bg-white flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-500">Connected Spreadsheet</div>
                  <div className="text-sm font-bold text-zinc-900 mt-0.5">
                    {settings.spreadsheetTitle || 'Cafe POS Ledger'}
                  </div>
                  <div className="text-xs text-zinc-500 font-mono mt-0.5">
                    ID: {settings.spreadsheetId.slice(0, 24)}... ·{' '}
                    {unsyncedOrders.length === 0
                      ? 'All orders synced'
                      : `${unsyncedOrders.length} pending sync`}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {settings.spreadsheetUrl && (
                    <a
                      href={settings.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>Open in Google Sheets</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmSyncAllModal(true)}
                    disabled={isSyncing}
                    className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>
                      {unsyncedOrders.length > 0
                        ? `Sync ${unsyncedOrders.length} Pending to Sheet`
                        : 'Update Daily Income Tab'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Selling Items Breakdown */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6">
          <h2 className="text-lg font-bold text-zinc-900">
            Today&apos;s Top Items Sold
          </h2>
          <p className="text-xs text-zinc-500 mt-1">
            Itemized quantity and gross revenue breakdown across today&apos;s orders.
          </p>

          {topSelling.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No items sold yet. Ring up an order on the Register to see item stats.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-zinc-200">
              {topSelling.map((item, idx) => (
                <div
                  key={item.name}
                  className="py-3 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-zinc-400 w-5">
                      0{idx + 1}.
                    </span>
                    <span className="font-semibold text-zinc-900">{item.name}</span>
                  </div>
                  <div className="font-mono tabular-nums text-xs text-zinc-600">
                    <span>{item.qty} sold</span>
                    <span className="mx-1.5">·</span>
                    <span className="font-bold text-zinc-900">
                      {formatIQD(item.revenue)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Order History Log Table in IQD */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              Completed Order Log ({filteredOrders.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Reprint any thermal receipt, delete a single order, or inspect Google Sheets sync status in Iraqi Dinar.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
              {(['All', 'Cash', 'Card'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentFilter(method)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    paymentFilter === method
                      ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            {orders.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => downloadOrdersCSV(orders, settings.cafeName)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-50 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearModal(true)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:text-red-700 hover:border-red-200 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Local Log</span>
                </button>
              </>
            )}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-sm text-zinc-500">
            No orders match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-[#FAF8F5] text-xs font-semibold text-zinc-600">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Time & Type</th>
                  <th className="py-3 px-4">Items & Modifiers</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Total (IQD)</th>
                  <th className="py-3 px-4">Sheets Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-sm">
                {filteredOrders.map((order) => {
                  const dt = new Date(order.createdAt);
                  return (
                    <tr key={order.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-zinc-900 tabular-nums whitespace-nowrap">
                        #{order.orderNumber}
                        <div className="text-xs font-sans font-normal text-zinc-500">
                          {order.customerLabel}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600 whitespace-nowrap font-mono tabular-nums">
                        {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        <div className="font-sans text-zinc-500">{order.orderType}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-700 max-w-md">
                        {formatOrderItemsSummary(order)}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono tabular-nums">
                        <span className="font-sans font-medium text-zinc-900">
                          {order.paymentMethod}
                        </span>
                        {order.paymentMethod === 'Cash' && (
                          <div className="text-zinc-500">
                            Tend {formatIQD(order.amountTendered)} · Chg{' '}
                            {formatIQD(order.changeDue)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-zinc-900 tabular-nums whitespace-nowrap">
                        {formatIQD(order.total)}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {order.syncedToSheets ? (
                          <span className="text-emerald-700 font-medium">
                            Synced to Sheet
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium">
                            Pending Sync
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {pendingDeleteOrderId === order.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-zinc-600">
                              Delete?
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteOrder(order.id);
                                setPendingDeleteOrderId(null);
                              }}
                              className="px-2.5 py-1 rounded-md bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteOrderId(null)}
                              className="px-2.5 py-1 rounded-md border border-zinc-300 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onReprintOrder(order)}
                              className="px-3 py-1.5 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-800 hover:bg-zinc-100 inline-flex items-center gap-1.5"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Print</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteOrderId(order.id)}
                              className="p-1.5 rounded-lg border border-zinc-200 text-zinc-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                              aria-label={`Delete order #${order.orderNumber}`}
                              title={`Delete order #${order.orderNumber}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Dialog before updating Google Sheets */}
      {confirmSyncAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900">
              Update Google Sheets Ledger?
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              This will append{' '}
              <strong>{unsyncedOrders.length} pending order(s)</strong> to the{' '}
              <strong>Order Summary</strong> tab and update totals on the{' '}
              <strong>Daily Income</strong> tab in IQD.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSyncAllModal(false)}
                className="px-4 py-2 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmSyncAllModal(false);
                  await onSyncOrdersToSheet(unsyncedOrders);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                Confirm & Update Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for clearing local order history */}
      {confirmClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900">
              Clear Local Order History?
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Are you sure you want to remove all {orders.length} order(s) from this device&apos;s local register history? Orders already synced to your Google Sheet will remain untouched in Google Drive.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearModal(false)}
                className="px-4 py-2 rounded-lg border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearModal(false);
                  onClearAllOrders();
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                Clear Local History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
