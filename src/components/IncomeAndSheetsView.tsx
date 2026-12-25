import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Trash2,
  Download,
  Settings,
  Link2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { CompletedOrder, CafeSettings } from '../types';
import { formatIQD } from '../data/defaultMenu';
import {
  formatOrderItemsSummary,
  downloadOrdersCSV,
} from '../utils/orderExport';
import { isValidSheetSyncUrl } from '../utils/sheetWebhook';

interface IncomeAndSheetsViewProps {
  orders: CompletedOrder[];
  settings: CafeSettings;
  isSyncing: boolean;
  syncError: string | null;
  syncSuccess: string | null;
  onSyncNow: () => Promise<void>;
  onOpenSettings: () => void;
  onReprintOrder: (order: CompletedOrder) => void;
  onDeleteOrder: (orderId: string) => void;
  onClearAllOrders: () => void;
}

export const IncomeAndSheetsView: React.FC<IncomeAndSheetsViewProps> = ({
  orders,
  settings,
  isSyncing,
  syncError,
  syncSuccess,
  onSyncNow,
  onOpenSettings,
  onReprintOrder,
  onDeleteOrder,
  onClearAllOrders,
}) => {
  const [paymentFilter, setPaymentFilter] = useState<'All' | 'Cash' | 'Card'>('All');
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

  const hasSyncUrl = isValidSheetSyncUrl(settings.sheetSyncUrl);
  const pendingCount = orders.filter((o) => !o.syncedToSheets).length;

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

      {/* Local Export & Google Sheet Sync URL Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                <h2 className="text-lg font-bold text-zinc-900">
                  Sales Export & Google Sheet Sync (IQD)
                </h2>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                All orders are saved locally on this device with no Google login required. Export to CSV anytime or configure your Google Sheet Sync URL in Settings.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Sync URL Status Card */}
            <div className="bg-[#FAF8F5] border border-zinc-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                    <Link2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Google Sheet Sync URL</span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {hasSyncUrl
                      ? pendingCount === 0
                        ? orders.length === 0
                          ? 'Sync URL ready — completed orders will POST here automatically.'
                          : 'Auto-sync active — all completed orders succeeded.'
                        : `${pendingCount} order(s) waiting to sync to your Google Sheet.`
                      : 'No valid Sync URL set yet. Paste your Google Apps Script Web App URL in Options to enable automatic syncing.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {hasSyncUrl && (
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={onSyncNow}
                      className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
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
                  )}
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-semibold hover:bg-zinc-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>{hasSyncUrl ? 'Edit URL' : 'Set URL in Options'}</span>
                  </button>
                </div>
              </div>
              {hasSyncUrl && (
                <div className="rounded-md border border-zinc-200 bg-white px-3 py-2 font-mono text-[11px] text-zinc-700 break-all">
                  {settings.sheetSyncUrl}
                </div>
              )}
              {syncError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="break-words min-w-0">{syncError}</span>
                </div>
              )}
              {syncSuccess && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{syncSuccess}</span>
                </div>
              )}
            </div>

            {/* Instant CSV Export */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] border border-zinc-200 rounded-lg p-4">
              <div>
                <div className="text-xs font-semibold text-zinc-900">
                  Export Orders to CSV (Google Sheets / Excel)
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  Download all {orders.length} local order(s) formatted in Iraqi Dinar for quick spreadsheet import.
                </div>
              </div>
              <button
                type="button"
                disabled={orders.length === 0}
                onClick={() => downloadOrdersCSV(orders, settings.cafeName)}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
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
              Reprint any thermal receipt, delete a single order, or export your sales log in Iraqi Dinar.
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
                  <th className="py-3 px-4">Status</th>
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
                        ) : hasSyncUrl ? (
                          <span className="text-amber-700 font-medium">
                            Pending Sync
                          </span>
                        ) : (
                          <span className="text-zinc-600 font-medium">
                            Saved Locally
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

      {/* Confirmation Dialog for clearing local order history */}
      {confirmClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900">
              Clear Local Order History?
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Are you sure you want to remove all {orders.length} order(s) from this device&apos;s local register history?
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
