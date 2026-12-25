import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Printer,
  ListOrdered,
} from 'lucide-react';
import { CompletedOrder } from '../types';
import { getModifierLabels } from '../data/defaultMenu';

interface ActiveOrdersRailProps {
  activeOrders: CompletedOrder[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onCompleteTicket: (orderId: string) => void;
  onReprintOrder: (order: CompletedOrder) => void;
}

function formatElapsed(createdAtIso: string, nowMs: number): {
  label: string;
  minutes: number;
} {
  const createdMs = new Date(createdAtIso).getTime();
  const diffSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  const minutes = Math.floor(diffSec / 60);
  const seconds = diffSec % 60;
  return {
    label: `${minutes}:${String(seconds).padStart(2, '0')}`,
    minutes,
  };
}

function getOrdinalLabel(index: number): string {
  if (index === 0) return 'NEXT';
  const num = index + 1;
  const mod10 = num % 10;
  const mod100 = num % 100;
  if (mod10 === 1 && mod100 !== 11) return `${num}st`;
  if (mod10 === 2 && mod100 !== 12) return `${num}nd`;
  if (mod10 === 3 && mod100 !== 13) return `${num}rd`;
  return `${num}th`;
}

export const ActiveOrdersRail: React.FC<ActiveOrdersRailProps> = ({
  activeOrders,
  isExpanded,
  onToggleExpanded,
  onCompleteTicket,
  onReprintOrder,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (activeOrders.length === 0) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeOrders.length]);

  const count = activeOrders.length;

  return (
    <section
      aria-label="Active orders queue"
      className="no-print bg-white border-b border-zinc-200 transition-all"
    >
      {/* Retractable Top Handle Strip */}
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex items-center justify-between gap-4 py-2">
          <button
            type="button"
            onClick={onToggleExpanded}
            className="flex items-center gap-2.5 text-left group min-w-0"
          >
            <span
              className={`inline-flex items-center justify-center w-6 h-6 rounded-md border transition-colors shrink-0 ${
                count > 0
                  ? 'bg-amber-700 border-amber-700 text-white'
                  : 'bg-zinc-100 border-zinc-200 text-zinc-500'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </span>

            <span className="text-xs font-bold text-zinc-900 whitespace-nowrap">
              Order Queue
            </span>

            <span
              className={`font-mono text-xs font-bold px-2 py-0.5 rounded tabular-nums shrink-0 ${
                count > 0
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-zinc-100 text-zinc-500'
              }`}
            >
              {count} waiting
            </span>

            {count > 0 && !isExpanded && (
              <span className="text-xs text-zinc-500 truncate hidden sm:inline">
                Next: #{activeOrders[0].orderNumber} (
                {activeOrders[0].items.reduce((s, i) => s + i.quantity, 0)} items
                {activeOrders[0].customerLabel
                  ? ` · ${activeOrders[0].customerLabel}`
                  : ''}
                )
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleExpanded}
            className="px-2.5 py-1 rounded-md border border-zinc-200 bg-[#FAF8F5] hover:bg-zinc-100 text-[11px] font-semibold text-zinc-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{isExpanded ? 'Hide Queue' : 'Show Queue'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Game-Style Ticket Rail (Oldest First: Left → Right) */}
      {isExpanded && (
        <div className="border-t border-zinc-200 bg-[#F4F0E8]">
          <div className="max-w-[1440px] mx-auto px-6 py-3.5">
            {count === 0 ? (
              <div className="py-4 text-center text-xs text-zinc-500">
                No unfinished orders right now. When you press{' '}
                <strong className="text-zinc-700">Complete &amp; Print</strong>,
                the new order ticket will pop up here in order.
              </div>
            ) : (
              <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5">
                {activeOrders.map((order, idx) => {
                  const elapsed = formatElapsed(order.createdAt, nowMs);
                  const isUrgent = elapsed.minutes >= 6;
                  const isWarm = elapsed.minutes >= 3 && elapsed.minutes < 6;
                  const totalQty = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  );

                  const topBarColor = isUrgent
                    ? 'bg-red-600'
                    : isWarm
                    ? 'bg-orange-500'
                    : idx === 0
                    ? 'bg-amber-700'
                    : 'bg-zinc-800';

                  const timerBadgeColor = isUrgent
                    ? 'text-red-700 bg-red-50 border-red-200'
                    : isWarm
                    ? 'text-orange-800 bg-orange-50 border-orange-200'
                    : 'text-zinc-700 bg-zinc-100 border-zinc-200';

                  return (
                    <article
                      key={order.id}
                      className={`w-[248px] shrink-0 rounded-xl border bg-white shadow-xs overflow-hidden flex flex-col justify-between transition-all ${
                        idx === 0
                          ? 'border-amber-700 ring-1 ring-amber-700/20'
                          : 'border-zinc-200'
                      }`}
                    >
                      <div>
                        {/* Colored Ticket Header Accent */}
                        <div
                          className={`${topBarColor} text-white px-3 py-1.5 flex items-center justify-between gap-2`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 uppercase tracking-wide shrink-0">
                              {getOrdinalLabel(idx)}
                            </span>
                            <span className="font-mono text-sm font-bold tabular-nums">
                              #{order.orderNumber}
                            </span>
                          </div>
                          <span className="text-[10px] font-semibold uppercase tracking-wide opacity-90 shrink-0">
                            {order.orderType}
                          </span>
                        </div>

                        {/* Customer + Live Elapsed Timer */}
                        <div className="px-3 py-2 border-b border-dashed border-zinc-200 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-800 truncate">
                            {order.customerLabel || 'Walk-in'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold tabular-nums shrink-0 ${timerBadgeColor}`}
                          >
                            <Clock className="w-2.5 h-2.5" />
                            <span>{elapsed.label}</span>
                          </span>
                        </div>

                        {/* Ticket Items */}
                        <div className="px-3 py-2.5 space-y-2 max-h-[170px] overflow-y-auto">
                          {order.items.map((line) => {
                            const labels = line.modifiers
                              ? getModifierLabels(line.modifiers)
                              : [];
                            const note =
                              line.modifiers?.notes || line.itemNotes || '';

                            return (
                              <div key={line.lineId} className="text-xs leading-snug">
                                <div className="flex items-start gap-1.5 font-semibold text-zinc-900">
                                  <span className="font-mono text-amber-800 font-bold tabular-nums shrink-0">
                                    {line.quantity}×
                                  </span>
                                  <span>{line.name}</span>
                                </div>
                                {labels.length > 0 && (
                                  <div className="pl-5 text-[10px] text-zinc-500 mt-0.5">
                                    {labels.join(' · ')}
                                  </div>
                                )}
                                {note && (
                                  <div className="pl-5 text-[10px] font-medium text-amber-800 mt-0.5">
                                    Note: {note}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Bottom Action Row: Check Off / Reprint */}
                      <div className="px-2.5 py-2 border-t border-zinc-100 bg-[#FAF8F5] flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCompleteTicket(order.id)}
                          className="flex-1 py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                          title={`Mark order #${order.orderNumber} finished and remove from queue`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>Done ({totalQty})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReprintOrder(order)}
                          className="p-2 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0"
                          aria-label={`Reprint order #${order.orderNumber}`}
                          title="Reprint receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
