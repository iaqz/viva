import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { CompletedOrder } from '../types';

let auth: ReturnType<typeof getAuth> | null = null;
let authInitError: string | null = null;

try {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
} catch (err: any) {
  authInitError = err?.message || 'Firebase auth could not be initialized.';
  console.warn('Google Sheets Auth initialization warning:', authInitError);
}

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

export function formatGoogleError(error: any): string {
  const code = error?.code || '';
  const msg = String(error?.message || error || '');
  const host =
    typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    return `Domain "${host}" is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, then try again (or use Export CSV below).`;
  }
  if (code === 'auth/internal-error' || msg.includes('auth/internal-error')) {
    return `Firebase returned auth/internal-error on "${host}". Check Google Cloud Console → APIs & Services → Credentials: (1) add "https://${host}/*" to your Browser API key's Website restrictions, and (2) add "https://${host}" to your OAuth 2.0 Web Client's Authorized JavaScript origins. Also make sure third-party cookies/popups aren't blocked.`;
  }
  if (code === 'auth/popup-blocked' || msg.includes('auth/popup-blocked')) {
    return 'Google Sign-In popup was blocked by the browser. Allow popups for this site and open the app in its own browser tab (not inside a frame), then try again.';
  }
  if (
    code === 'auth/popup-closed-by-user' ||
    msg.includes('auth/popup-closed-by-user')
  ) {
    return 'Sign-in popup was closed before finishing. Click "Sign in with Google" again to complete login.';
  }
  if (
    code === 'auth/cancelled-popup-request' ||
    msg.includes('auth/cancelled-popup-request')
  ) {
    return 'Another sign-in window is already open. Close it and try again.';
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return 'Google Sign-In is not supported inside this embedded frame. Open the app in a full browser tab (Chrome/Edge) to sign in.';
  }
  if (msg.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') || msg.includes('insufficient authentication scopes')) {
    return 'Google Sheets permission was not granted. Click "Sign in with Google" again and make sure to check the Google Sheets and Google Drive permission boxes.';
  }
  if (msg.includes('403') && msg.toLowerCase().includes('sheets')) {
    return 'Google Sheets API returned 403 Forbidden. Check that Google Sheets API is enabled in your Google Cloud project and that you granted Sheets access when signing in.';
  }
  if (msg.includes('401') || msg === 'AUTH_REQUIRED') {
    return 'Your Google sign-in session expired. Please click "Sign in with Google" again.';
  }
  return msg || 'Google Sheets request failed. Please try again.';
}

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory only (never in localStorage or sessionStorage).
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  if (!auth) {
    if (onAuthFailure) onAuthFailure();
    return () => {};
  }
  try {
    return onAuthStateChanged(
      auth,
      async (user: User | null) => {
        if (user) {
          if (cachedAccessToken) {
            if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
          } else if (!isSigningIn) {
            cachedAccessToken = null;
            if (onAuthFailure) onAuthFailure();
          }
        } else {
          cachedAccessToken = null;
          if (onAuthFailure) onAuthFailure();
        }
      },
      () => {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    );
  } catch {
    if (onAuthFailure) onAuthFailure();
    return () => {};
  }
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (!auth) {
    throw new Error(authInitError || 'Google Sign-In is unavailable on this host.');
  }
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google OAuth access token.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('Google Sign-In error:', error);
    throw new Error(formatGoogleError(error));
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logoutGoogle = async () => {
  if (auth) {
    await auth.signOut();
  }
  cachedAccessToken = null;
};

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
}

export function formatOrderItemsSummary(order: CompletedOrder): string {
  return order.items
    .map((item) => {
      const modParts: string[] = [];
      if (item.modifiers) {
        if (item.modifiers.selections && item.modifiers.selections.length > 0) {
          item.modifiers.selections.forEach((s) => modParts.push(s.label));
        } else {
          if (item.modifiers.size && item.modifiers.size !== 'Regular') {
            modParts.push(item.modifiers.size);
          }
          if (item.modifiers.milk && item.modifiers.milk !== 'Whole Milk') {
            modParts.push(item.modifiers.milk);
          }
          if (item.modifiers.iceTemp) modParts.push(item.modifiers.iceTemp);
          if (
            item.modifiers.sweetness &&
            item.modifiers.sweetness !== 'Regular (100%)'
          ) {
            modParts.push(item.modifiers.sweetness);
          }
        }
        if (item.modifiers.notes) modParts.push(`Note: ${item.modifiers.notes}`);
      } else if (item.itemNotes) {
        modParts.push(`Note: ${item.itemNotes}`);
      }
      const modString = modParts.length > 0 ? ` [${modParts.join(', ')}]` : '';
      const totalItemPrice = Math.round(item.unitPrice * item.quantity).toLocaleString('en-US');
      return `${item.quantity}x ${item.name}${modString} (${totalItemPrice} IQD)`;
    })
    .join(' | ');
}

const ORDER_SUMMARY_HEADERS = [
  'Order #',
  'Date',
  'Time',
  'Customer / Label',
  'Order Type',
  'Items & Customizations',
  'Total Item Qty',
  'Subtotal (IQD)',
  'Tax (IQD)',
  'Total (IQD)',
  'Payment Method',
  'Tendered (IQD)',
  'Change Given (IQD)',
];

const DAILY_INCOME_HEADERS = [
  'Date',
  'Total Orders',
  'Items Sold',
  'Cash Revenue (IQD)',
  'Card Revenue (IQD)',
  'Total Tax Collected (IQD)',
  'Net Sales Subtotal (IQD)',
  'Gross Income (IQD)',
  'Last Updated',
];

/**
 * Creates a brand-new Google Sheet with "Order Summary" and "Daily Income" tabs
 * and populates clean headers on both tabs.
 */
export async function createCafeLedgerSpreadsheet(cafeName: string): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
}> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const title = `${cafeName} — POS Sales & Income Ledger (${todayStr})`;

  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: 'Order Summary',
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: 'Daily Income',
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  if (!createRes.ok) {
    const errBody = await createRes.text();
    throw new Error(
      formatGoogleError(new Error(`Failed to create spreadsheet: ${createRes.status} ${errBody}`))
    );
  }

  const created = await createRes.json();
  const spreadsheetId: string = created.spreadsheetId;
  const spreadsheetUrl: string = created.spreadsheetUrl;

  // Populate headers in both tabs via batchUpdate values
  const headerRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: "'Order Summary'!A1:M1",
            values: [ORDER_SUMMARY_HEADERS],
          },
          {
            range: "'Daily Income'!A1:I1",
            values: [DAILY_INCOME_HEADERS],
          },
        ],
      }),
    }
  );

  if (!headerRes.ok) {
    const errBody = await headerRes.text();
    throw new Error(
      formatGoogleError(new Error(`Sheet created, but failed to write headers: ${headerRes.status} ${errBody}`))
    );
  }

  return {
    spreadsheetId,
    spreadsheetTitle: title,
    spreadsheetUrl,
  };
}

/**
 * Verifies an existing spreadsheet and ensures "Order Summary" and "Daily Income" tabs exist.
 */
export async function ensureLedgerTabsOnSpreadsheet(spreadsheetId: string): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
}> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const metaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!metaRes.ok) {
    const errBody = await metaRes.text();
    if (metaRes.status === 401 || metaRes.status === 403) {
      throw new Error(formatGoogleError(new Error(`${metaRes.status} ${errBody}`)));
    }
    throw new Error(
      'Could not access that Google Sheet. Make sure the ID is valid and you have edit permission.'
    );
  }

  const meta = await metaRes.json();
  const existingTitles = new Set<string>(
    (meta.sheets || []).map((s: any) => s.properties?.title)
  );

  const requests: any[] = [];
  if (!existingTitles.has('Order Summary')) {
    requests.push({
      addSheet: {
        properties: { title: 'Order Summary', gridProperties: { frozenRowCount: 1 } },
      },
    });
  }
  if (!existingTitles.has('Daily Income')) {
    requests.push({
      addSheet: {
        properties: { title: 'Daily Income', gridProperties: { frozenRowCount: 1 } },
      },
    });
  }

  if (requests.length > 0) {
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    });

    // Write headers to newly added tabs
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: "'Order Summary'!A1:M1",
            values: [ORDER_SUMMARY_HEADERS],
          },
          {
            range: "'Daily Income'!A1:I1",
            values: [DAILY_INCOME_HEADERS],
          },
        ],
      }),
    });
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.properties?.title || 'Connected Cafe Sheet',
    spreadsheetUrl: meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

/**
 * Appends one or more unsynced orders to 'Order Summary' and updates 'Daily Income' summary rows.
 */
export async function syncOrdersToGoogleSheet(
  spreadsheetId: string,
  ordersToAppend: CompletedOrder[],
  allOrders: CompletedOrder[]
): Promise<void> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  // Ensure tabs exist first
  await ensureLedgerTabsOnSpreadsheet(spreadsheetId);

  if (ordersToAppend.length > 0) {
    const orderRows = ordersToAppend.map((order) => {
      const dt = new Date(order.createdAt);
      const dateStr = dt.toLocaleDateString('en-CA'); // YYYY-MM-DD
      const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const totalQty = order.items.reduce((acc, i) => acc + i.quantity, 0);

      return [
        `#${order.orderNumber}`,
        dateStr,
        timeStr,
        order.customerLabel || 'Walk-in',
        order.orderType,
        formatOrderItemsSummary(order),
        totalQty,
        Math.round(order.subtotal),
        Math.round(order.tax),
        Math.round(order.total),
        order.paymentMethod,
        Math.round(order.amountTendered),
        Math.round(order.changeDue),
      ];
    });

    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'Order Summary'!A:M:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: orderRows,
        }),
      }
    );

    if (!appendRes.ok) {
      const errText = await appendRes.text();
      throw new Error(`Failed to append orders to Google Sheet: ${errText}`);
    }
  }

  // Group all orders by Date (YYYY-MM-DD) and write the Daily Income summary tab
  const byDate = new Map<
    string,
    {
      ordersCount: number;
      itemsSold: number;
      cashRevenue: number;
      cardRevenue: number;
      taxCollected: number;
      subtotalSales: number;
      grossIncome: number;
    }
  >();

  allOrders.forEach((ord) => {
    const dStr = new Date(ord.createdAt).toLocaleDateString('en-CA');
    const current = byDate.get(dStr) || {
      ordersCount: 0,
      itemsSold: 0,
      cashRevenue: 0,
      cardRevenue: 0,
      taxCollected: 0,
      subtotalSales: 0,
      grossIncome: 0,
    };
    current.ordersCount += 1;
    current.itemsSold += ord.items.reduce((sum, item) => sum + item.quantity, 0);
    if (ord.paymentMethod === 'Cash') {
      current.cashRevenue += ord.total;
    } else {
      current.cardRevenue += ord.total;
    }
    current.taxCollected += ord.tax;
    current.subtotalSales += ord.subtotal;
    current.grossIncome += ord.total;
    byDate.set(dStr, current);
  });

  const nowStamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dailyRows = Array.from(byDate.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateStr, stats]) => [
      dateStr,
      stats.ordersCount,
      stats.itemsSold,
      Math.round(stats.cashRevenue),
      Math.round(stats.cardRevenue),
      Math.round(stats.taxCollected),
      Math.round(stats.subtotalSales),
      Math.round(stats.grossIncome),
      nowStamp,
    ]);

  const dailyValues = [DAILY_INCOME_HEADERS, ...dailyRows];

  // Clear old summary rows first so deleted orders don't leave stale rows behind
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'Daily Income'!A2:I:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const dailyRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'Daily Income'!A1:I${dailyValues.length}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: dailyValues,
      }),
    }
  );

  if (!dailyRes.ok) {
    const errBody = await dailyRes.text();
    throw new Error(
      formatGoogleError(new Error(`Failed to update Daily Income tab: ${dailyRes.status} ${errBody}`))
    );
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports all local orders to a CSV file ready for Google Sheets or Excel import.
 */
export function downloadOrdersCSV(orders: CompletedOrder[], cafeName: string): void {
  const rows = [
    ORDER_SUMMARY_HEADERS,
    ...orders.map((order) => {
      const dt = new Date(order.createdAt);
      const dateStr = dt.toLocaleDateString('en-CA');
      const timeStr = dt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const totalQty = order.items.reduce((acc, i) => acc + i.quantity, 0);
      return [
        `#${order.orderNumber}`,
        dateStr,
        timeStr,
        order.customerLabel || 'Walk-in',
        order.orderType,
        formatOrderItemsSummary(order),
        totalQty,
        Math.round(order.subtotal),
        Math.round(order.tax),
        Math.round(order.total),
        order.paymentMethod,
        Math.round(order.amountTendered),
        Math.round(order.changeDue),
      ];
    }),
  ];

  const csvContent = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayStr = new Date().toISOString().slice(0, 10);
  const safeName = (cafeName || 'cafe-pos').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.download = `${safeName}-orders-${todayStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
