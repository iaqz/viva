import { CompletedOrder } from '../types';
import { formatOrderItemsSummary } from './orderExport';

export interface SheetOrderWebhookPayload {
  orderId: string;
  items: string;
  payment: string;
  cost: number;
  total: number;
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

export function buildOrderWebhookPayload(
  order: CompletedOrder
): SheetOrderWebhookPayload {
  return {
    orderId: order.id,
    items: formatOrderItemsSummary(order),
    payment: order.paymentMethod,
    cost: Math.round(order.subtotal),
    total: Math.round(order.total),
  };
}

/**
 * Sends a single completed order via fetch() POST with mode: 'no-cors' to the user's
 * Google Sheet Sync URL. Because no-cors returns an opaque response, do not read
 * res.ok, res.text(), or res.json(); resolving without throwing counts as synced.
 */
export async function postOrderToSheetSyncUrl(
  syncUrl: string,
  order: CompletedOrder
): Promise<void> {
  const trimmedUrl = syncUrl.trim();
  if (!isValidSheetSyncUrl(trimmedUrl)) {
    throw new Error('Invalid Google Sheet Sync URL. Must start with https:// or http://.');
  }

  const payload = buildOrderWebhookPayload(order);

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
    var sheet = ss.getSheetByName('Orders') || ss.insertSheet('Orders');

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(['Order ID', 'Items', 'Payment', 'Cost', 'Total', 'Timestamp']);
      sheet.setFrozenRows(1);
    }

    // Prevent duplicate rows if the same orderId is retried
    var lastRow = sheet.getLastRow();
    if (lastRow > 1 && data.orderId) {
      var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(data.orderId)) {
          return ContentService
            .createTextOutput(JSON.stringify({ status: 'ok', ok: true, duplicate: true }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    sheet.appendRow([
      data.orderId || '',
      data.items || '',
      data.payment || '',
      data.cost != null ? data.cost : 0,
      data.total != null ? data.total : 0,
      new Date().toISOString()
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}`;
