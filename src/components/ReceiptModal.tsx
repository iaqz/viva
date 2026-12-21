import React from 'react';
import { Printer, X, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { CompletedOrder, CafeSettings } from '../types';
import { formatIQD, getModifierLabels } from '../data/defaultMenu';

interface ThermalReceiptContentProps {
  order: CompletedOrder;
  settings: CafeSettings;
}

export const ThermalReceiptContent: React.FC<ThermalReceiptContentProps> = ({
  order,
  settings,
}) => {
  const dt = new Date(order.createdAt);
  const dateStr = dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
  const timeStr = dt.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="font-mono text-black bg-white select-all">
      {/* Header */}
      <div className="text-center pb-2 border-b border-dashed border-black">
        <div className="font-bold text-sm tracking-tight uppercase">
          {settings.cafeName}
        </div>
        <div className="text-[11px] text-zinc-800 mt-0.5">{settings.cafeAddress}</div>
        {settings.cafePhone && (
          <div className="text-[11px] text-zinc-800">Tel: {settings.cafePhone}</div>
        )}
      </div>

      {/* Order Callout */}
      <div className="py-2 border-b border-dashed border-black text-[11px] space-y-0.5">
        <div className="flex justify-between font-bold text-xs">
          <span>ORDER #{order.orderNumber}</span>
          <span>{order.orderType.toUpperCase()}</span>
        </div>
        <div className="flex justify-between">
          <span>Customer: {order.customerLabel || 'Walk-in'}</span>
          <span>{timeStr}</span>
        </div>
        <div className="flex justify-between">
          <span>Date: {dateStr}</span>
          <span>Paid: {order.paymentMethod}</span>
        </div>
      </div>

      {/* Column Labels */}
      <div className="flex justify-between text-[10px] font-bold py-1 border-b border-dashed border-black">
        <span>QTY ITEM</span>
        <span>AMT (IQD)</span>
      </div>

      {/* Line Items */}
      <div className="py-2 border-b border-dashed border-black space-y-2 text-[11px]">
        {order.items.map((item) => {
          const lineTotal = item.unitPrice * item.quantity;
          return (
            <div key={item.lineId}>
              <div className="flex justify-between font-semibold">
                <span>
                  {item.quantity}x {item.name}
                </span>
                <span className="tabular-nums">{formatIQD(lineTotal)}</span>
              </div>
              {item.modifiers && (() => {
                const modLabels = getModifierLabels(item.modifiers);
                return (
                  <div className="pl-3 text-[10px] text-zinc-800 leading-tight space-y-0.5 mt-0.5">
                    {modLabels.length > 0 && (
                      <div>· {modLabels.join(' / ')}</div>
                    )}
                    {item.modifiers.notes && (
                      <div>· Note: {item.modifiers.notes}</div>
                    )}
                  </div>
                );
              })()}
              {!item.modifiers && item.itemNotes && (
                <div className="pl-3 text-[10px] text-zinc-800 leading-tight mt-0.5">
                  · Note: {item.itemNotes}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Totals & Tender */}
      <div className="py-2 border-b border-dashed border-black text-[11px] space-y-1">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatIQD(order.subtotal)}</span>
        </div>
        {settings.taxRatePercent > 0 && (
          <div className="flex justify-between">
            <span>Tax ({settings.taxRatePercent}%)</span>
            <span className="tabular-nums">{formatIQD(order.tax)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-sm pt-1 border-t border-dotted border-black">
          <span>TOTAL</span>
          <span className="tabular-nums">{formatIQD(order.total)}</span>
        </div>
        <div className="flex justify-between pt-1">
          <span>{order.paymentMethod} Tendered</span>
          <span className="tabular-nums">{formatIQD(order.amountTendered)}</span>
        </div>
        {order.paymentMethod === 'Cash' && (
          <div className="flex justify-between font-bold">
            <span>Change Due</span>
            <span className="tabular-nums">{formatIQD(order.changeDue)}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-2 text-center text-[10px] space-y-0.5">
        <div>{settings.receiptFooter}</div>
        <div className="pt-0.5 font-bold tracking-widest">*** CUSTOMER COPY ***</div>
      </div>
    </div>
  );
};

interface ReceiptModalProps {
  order: CompletedOrder;
  settings: CafeSettings;
  onClose: () => void;
  onTriggerPrint: (order: CompletedOrder) => void;
  onChangePaperWidth: (width: '58mm' | '80mm') => void;
  syncStatusMessage?: string | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  order,
  settings,
  onClose,
  onTriggerPrint,
  onChangePaperWidth,
  syncStatusMessage,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 no-print backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-[#FAF8F5] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                Order #{order.orderNumber} Ready to Print
              </h3>
              <p className="text-xs text-zinc-500">
                {order.paymentMethod === 'Cash'
                  ? `Cash · Change Due: ${formatIQD(order.changeDue)}`
                  : 'Paid by Card / Digital'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100"
            aria-label="Close receipt preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Paper Roll Size Selector & Sync Feedback */}
        <div className="px-5 py-2.5 bg-zinc-100 border-b border-zinc-200 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-600 font-medium">Roll Width:</span>
            <div className="inline-flex rounded-md bg-zinc-200/80 p-0.5">
              <button
                type="button"
                onClick={() => onChangePaperWidth('58mm')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  settings.paperWidth === '58mm'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                58mm Mini
              </button>
              <button
                type="button"
                onClick={() => onChangePaperWidth('80mm')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  settings.paperWidth === '80mm'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                80mm Standard
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 text-zinc-600">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              {order.syncedToSheets
                ? 'Logged to Sheets'
                : syncStatusMessage || 'Saved locally'}
            </span>
          </div>
        </div>

        {/* Receipt Paper Preview Area */}
        <div className="p-6 overflow-y-auto flex justify-center bg-zinc-200/60 flex-1">
          <div
            className={`bg-white shadow-md border border-zinc-300 p-4 transition-all ${
              settings.paperWidth === '58mm' ? 'w-[240px]' : 'w-[310px]'
            }`}
          >
            <ThermalReceiptContent order={order} settings={settings} />
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 py-4 bg-white border-t border-zinc-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg border border-zinc-300 text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors whitespace-nowrap"
          >
            Start Next Order
          </button>
          <button
            type="button"
            onClick={() => onTriggerPrint(order)}
            className="flex-1 py-2.5 px-4 rounded-lg bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print on Mini Printer ({settings.paperWidth})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
