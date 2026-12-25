import { CompletedOrder } from '../types';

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
