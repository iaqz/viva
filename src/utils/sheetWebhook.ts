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
 * Sends a single completed order via real CORS fetch() POST to the user's
 * Google Sheet Sync URL (no `no-cors`). Throws an Error with the exact failure
 * details if the network request fails, `res.ok` is false, or the script reports
 * an error status.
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

  const res = await fetch(trimmedUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text().catch(() => '');
  const trimmedText = rawText.trim();

  if (!res.ok) {
    const detail = trimmedText.slice(0, 300);
    throw new Error(
      detail
        ? `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}: ${detail}`
        : `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''} from Google Sheet Sync URL`
    );
  }

  if (trimmedText) {
    try {
      const parsed = JSON.parse(trimmedText) as {
        status?: unknown;
        ok?: unknown;
        error?: unknown;
        message?: unknown;
      };
      const statusText =
        typeof parsed.status === 'string' ? parsed.status.trim().toLowerCase() : '';
      const errorText =
        typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim()
          : typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim()
          : '';

      if (
        parsed.ok === false ||
        statusText === 'error' ||
        statusText === 'fail' ||
        statusText === 'failed'
      ) {
        throw new Error(
          errorText ||
            (typeof parsed.status === 'string'
              ? `Sheet returned status "${parsed.status}"`
              : 'Sheet script returned ok: false')
        );
      }

      if (
        statusText &&
        statusText !== 'ok' &&
        statusText !== 'success' &&
        parsed.ok !== true
      ) {
        throw new Error(
          errorText || `Unexpected response status "${String(parsed.status)}"`
        );
      }
    } catch (err) {
      if (err instanceof SyntaxError) {
        if (/<!doctype html|<html/i.test(trimmedText)) {
          throw new Error(
            'Received an HTML page instead of JSON. Deploy your Apps Script Web App with "Who has access: Anyone".'
          );
        }
      } else {
        throw err;
      }
    }
  }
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
