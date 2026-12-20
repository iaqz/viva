import React, { useState } from 'react';
import { X, Plus, Minus, ArrowLeft, Check } from 'lucide-react';
import {
  MenuItem,
  ItemModifiers,
  ModifierGroup,
  SelectedModifierEntry,
} from '../types';
import { formatIQD, formatPriceDeltaIQD } from '../data/defaultMenu';

interface ModifierModalProps {
  item: MenuItem;
  modifierGroups: ModifierGroup[];
  onClose: () => void;
  onConfirmAdd: (
    item: MenuItem,
    quantity: number,
    modifiers: ItemModifiers | undefined,
    modifierExtra: number,
    itemNotes: string
  ) => void;
}

export const ModifierModal: React.FC<ModifierModalProps> = ({
  item,
  modifierGroups,
  onClose,
  onConfirmAdd,
}) => {
  // Initialize selected option IDs per group using defaults (and respecting item.defaultTemp)
  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string[]>>(() => {
    const initial: Record<string, string[]> = {};
    modifierGroups.forEach((group) => {
      if (group.selectionType === 'single' && group.options.length > 0) {
        let chosen =
          group.options.find((o) => o.id === group.defaultOptionId) ||
          group.options[0];
        if (item.defaultTemp) {
          const tempMatch = group.options.find(
            (o) => o.label.toLowerCase() === item.defaultTemp!.toLowerCase()
          );
          if (tempMatch) chosen = tempMatch;
        }
        initial[group.id] = [chosen.id];
      } else {
        initial[group.id] = [];
      }
    });
    return initial;
  });

  const [notes, setNotes] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  const toggleOption = (group: ModifierGroup, optionId: string) => {
    setSelectedByGroup((prev) => {
      const current = prev[group.id] || [];
      if (group.selectionType === 'single') {
        return { ...prev, [group.id]: [optionId] };
      }
      const exists = current.includes(optionId);
      const next = exists
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
      return { ...prev, [group.id]: next };
    });
  };

  // Build dynamic selection entries & compute total IQD price adjustment
  const selections: SelectedModifierEntry[] = [];
  if (item.hasModifiers) {
    modifierGroups.forEach((group) => {
      const chosenIds = selectedByGroup[group.id] || [];
      group.options.forEach((opt) => {
        if (chosenIds.includes(opt.id)) {
          selections.push({
            groupId: group.id,
            groupName: group.name,
            optionId: opt.id,
            label: opt.label,
            priceDelta: opt.priceDelta,
          });
        }
      });
    });
  }

  const modifierExtra = item.hasModifiers
    ? selections.reduce((sum, s) => sum + s.priceDelta, 0)
    : 0;

  const unitPrice = Math.max(0, Math.round(item.price + modifierExtra));
  const lineTotal = unitPrice * quantity;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (item.hasModifiers && selections.length > 0) {
      onConfirmAdd(
        item,
        quantity,
        {
          selections,
          notes: notes.trim(),
        },
        modifierExtra,
        notes.trim()
      );
    } else if (item.hasModifiers && notes.trim()) {
      onConfirmAdd(item, quantity, { selections: [], notes: notes.trim() }, 0, notes.trim());
    } else {
      onConfirmAdd(item, quantity, undefined, 0, notes.trim());
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-xl rounded-xl border border-zinc-200 bg-white shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-6 py-4 bg-[#FAF8F5]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 -ml-1.5 text-zinc-700 hover:text-zinc-900 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 transition-colors shrink-0"
              aria-label="Back to register"
              title="Back to register"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-zinc-500">
                {item.category}
                {item.subsection ? ` › ${item.subsection}` : ''} · Base{' '}
                {formatIQD(item.price)}
              </p>
              <h2 className="text-xl font-bold text-zinc-900 mt-0.5 truncate">
                {item.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-200/60 transition-colors shrink-0"
            aria-label="Close customization modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleConfirm}
          className="p-6 space-y-5 max-h-[78vh] overflow-y-auto"
        >
          {item.hasModifiers &&
            modifierGroups.map((group) => {
              if (group.options.length === 0) return null;
              const chosenIds = selectedByGroup[group.id] || [];
              return (
                <div key={group.id}>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-zinc-700">
                      {group.name}
                    </label>
                    {group.selectionType === 'multi' && (
                      <span className="text-[11px] text-zinc-400">
                        Select any
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {group.options.map((opt) => {
                      const active = chosenIds.includes(opt.id);
                      const priceLabel = formatPriceDeltaIQD(opt.priceDelta);

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleOption(group, opt.id)}
                          className={`min-h-[42px] px-3 py-2 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                            active
                              ? 'border-amber-700 bg-amber-50/70 text-zinc-900 font-semibold'
                              : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                          }`}
                        >
                          <span className="text-xs leading-tight flex items-center gap-1.5 min-w-0">
                            {group.selectionType === 'multi' && active && (
                              <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            )}
                            <span className="truncate">{opt.label}</span>
                          </span>
                          {(opt.priceDelta !== 0 || group.selectionType === 'single') &&
                            !(group.selectionType === 'single' && opt.priceDelta === 0 && group.options.every((o) => o.priceDelta === 0)) && (
                              <span
                                className={`text-[11px] font-mono tabular-nums shrink-0 ${
                                  opt.priceDelta > 0
                                    ? 'text-amber-800'
                                    : 'text-zinc-500'
                                }`}
                              >
                                {priceLabel}
                              </span>
                            )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

          {/* Custom Notes */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Barista / Kitchen Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                item.hasModifiers
                  ? 'e.g., Extra caramel drizzle, oat foam...'
                  : 'e.g., Warmed up, extra napkin...'
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
            />
          </div>

          {/* Quantity & Submit Footer */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-zinc-200">
            <div className="flex items-center gap-2 border border-zinc-300 rounded-lg p-1 bg-[#FAF8F5]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-9 h-9 flex items-center justify-center rounded-md text-zinc-700 hover:bg-white transition-colors"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center font-mono font-bold text-sm tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-9 h-9 flex items-center justify-center rounded-md text-zinc-700 hover:bg-white transition-colors"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg border border-zinc-300 text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-amber-700 text-white text-sm font-semibold hover:bg-amber-800 transition-colors whitespace-nowrap flex items-center gap-2"
              >
                <span>Add to Order</span>
                <span className="font-mono tabular-nums">
                  {formatIQD(lineTotal)}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
