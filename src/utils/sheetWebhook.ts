import { CompletedOrder } from '../types';
import { formatOrderItemsSummary } from './orderExport';

export interface DailyIncomeRowPayload {
  date: string;
  totalOrders: number;
  itemsSold: number;
  cashRevenue: number;
  cardRevenue: number;
  taxCollected: number;
  netSalesSubtotal: number;
  grossIncome: number;
  lastUpdated: string;
}

export interface SheetOrderRowPayload {
  id: string;
  orderNumber: string;
  date: string;
  time: string;
  customerLabel: string;
  orderType: string;
  itemsSummary: string;
  totalQty: number;
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: string;
  amountTendered: number;
  changeDue: number;
  createdAt: string;
}

export function isValidSheetSyncUrl(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildOrderRowPayload(order: CompletedOrder): SheetOrderRowPayload {
  const dt = new Date(order.createdAt);
  const totalQty = order.items.reduce((acc, i) => acc + i.quantity, 0);
  return {
    id: order.id,
    orderNumber: `#${order.orderNumber}`,
    date: dt.toLocaleDateString('en-CA'),
    time: dt.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    customerLabel: order.customerLabel || 'Walk-in',
    orderType: order.orderType,
    itemsSummary: formatOrderItemsSummary(order),
    totalQty,
    subtotal: Math.round(order.subtotal),
    tax: Math.round(order.tax),
    total: Math.round(order.total),
    paymentMethod: order.paymentMethod,
    amountTendered: Math.round(order.amountTendered),
    changeDue: Math.round(order.changeDue),
    createdAt: order.createdAt,
  };
}

export function buildDailyIncomePayload(
  allOrders: CompletedOrder[]
): DailyIncomeRowPayload[] {
  const byDate = new Map<
    string,
    {
      totalOrders: number;
      itemsSold: number;
      cashRevenue: number;
      cardRevenue: number;
      taxCollected: number;
      netSalesSubtotal: number;
      grossIncome: number;
    }
  >();

  allOrders.forEach((ord) => {
    const dateStr = new Date(ord.createdAt).toLocaleDateString('en-CA');
    const current = byDate.get(dateStr) || {
      totalOrders: 0,
      itemsSold: 0,
      cashRevenue: 0,
      cardRevenue: 0,
      taxCollected: 0,
      netSalesSubtotal: 0,
      grossIncome: 0,
    };
    current.totalOrders += 1;
    current.itemsSold += ord.items.reduce((sum, item) => sum + item.quantity, 0);
    if (ord.paymentMethod === 'Cash') {
      current.cashRevenue += ord.total;
    } else {
      current.cardRevenue += ord.total;
    }
    current.taxCollected += ord.tax;
    current.netSalesSubtotal += ord.subtotal;
    current.grossIncome += ord.total;
    byDate.set(dateStr, current);
  });

  const lastUpdated = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return Array.from(byDate.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, stats]) => ({
      date,
      totalOrders: stats.totalOrders,
      itemsSold: stats.itemsSold,
      cashRevenue: Math.round(stats.cashRevenue),
      cardRevenue: Math.round(stats.cardRevenue),
      taxCollected: Math.round(stats.taxCollected),
      netSalesSubtotal: Math.round(stats.netSalesSubtotal),
      grossIncome: Math.round(stats.grossIncome),
      lastUpdated,
    }));
}

/**
 * Posts orders and refreshed Daily Income summary to a user-provided Google Apps Script
 * Web App URL (no Google Sign-In / OAuth required).
 * Uses Content-Type text/plain + mode 'no-cors' so Apps Script accepts cross-origin
 * requests cleanly from GitHub Pages, localhost, and installed PWAs without preflight errors.
 */
export async function postToSheetSyncUrl(
  syncUrl: string,
  action: 'appendOrders' | 'updateDailySummary' | 'test',
  ordersToAppend: CompletedOrder[],
  allOrders: CompletedOrder[],
  cafeName: string
): Promise<void> {
  const trimmedUrl = syncUrl.trim();
  if (!isValidSheetSyncUrl(trimmedUrl)) {
    throw new Error('Please enter a valid https:// Google Sheet Sync URL.');
  }

  const orderedAppend = [...ordersToAppend].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const payload = {
    action,
    cafeName: cafeName || 'CAFE COUNTER',
    sentAt: new Date().toISOString(),
    orders: orderedAppend.map(buildOrderRowPayload),
    dailyIncome: buildDailyIncomePayload(allOrders),
  };

  // Use text/plain to avoid CORS preflight OPTIONS requests that Google Apps Script rejects
  await fetch(trimmedUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });
}

export const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Order Summary tab
    var orderSheet = ss.getSheetByName('Order Summary');
    if (!orderSheet) {
      orderSheet = ss.insertSheet('Order Summary');
      orderSheet.appendRow([
        'Order #', 'Date', 'Time', 'Customer / Label', 'Order Type',
        'Items & Customizations', 'Total Item Qty', 'Subtotal (IQD)',
        'Tax (IQD)', 'Total (IQD)', 'Payment Method', 'Tendered (IQD)',
        'Change Given (IQD)', 'Order ID'
      ]);
      orderSheet.setFrozenRows(1);
    }

    if (data.action === 'appendOrders' && Array.isArray(data.orders) && data.orders.length > 0) {
      var existingIds = {};
      var lastRow = orderSheet.getLastRow();
      if (lastRow > 1) {
        var idValues = orderSheet.getRange(2, 14, lastRow - 1, 1).getValues();
        for (var i = 0; i < idValues.length; i++) {
          if (idValues[i][0]) existingIds[String(idValues[i][0])] = true;
        }
      }
      data.orders.forEach(function (o) {
        if (o.id && existingIds[String(o.id)]) return;
        orderSheet.appendRow([
          o.orderNumber, o.date, o.time, o.customerLabel, o.orderType,
          o.itemsSummary, o.totalQty, o.subtotal, o.tax, o.total,
          o.paymentMethod, o.amountTendered, o.changeDue, o.id
        ]);
      });
    }

    // 2. Daily Income tab
    if (Array.isArray(data.dailyIncome)) {
      var dailySheet = ss.getSheetByName('Daily Income');
      if (!dailySheet) {
        dailySheet = ss.insertSheet('Daily Income');
      }
      dailySheet.clearContents();
      dailySheet.appendRow([
        'Date', 'Total Orders', 'Items Sold', 'Cash Revenue (IQD)',
        'Card Revenue (IQD)', 'Total Tax Collected (IQD)',
        'Net Sales Subtotal (IQD)', 'Gross Income (IQD)', 'Last Updated'
      ]);
      dailySheet.setFrozenRows(1);
      data.dailyIncome.forEach(function (d) {
        dailySheet.appendRow([
          d.date, d.totalOrders, d.itemsSold, d.cashRevenue,
          d.cardRevenue, d.taxCollected, d.netSalesSubtotal,
          d.grossIncome, d.lastUpdated
        ]);
      });
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}`;
