import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Check,
  ArrowUp,
  ArrowDown,
  SlidersHorizontal,
} from 'lucide-react';
import { ModifierGroup, ModifierOption } from '../types';
import { formatPriceDeltaIQD } from '../data/defaultMenu';

interface ModifierManagerPanelProps {
  modifierGroups: ModifierGroup[];
  onChangeModifierGroups: (next: ModifierGroup[]) => void;
}

export const ModifierManagerPanel: React.FC<ModifierManagerPanelProps> = ({
  modifierGroups,
  onChangeModifierGroups,
}) => {
  // Add New Group Form
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupType, setNewGroupType] = useState<'single' | 'multi'>('single');
  const [groupError, setGroupError] = useState<string | null>(null);

  // Per-group Add Option Drafts
  const [optionDrafts, setOptionDrafts] = useState<
    Record<string, { label: string; priceDelta: string }>
  >({});

  // Inline Delete Group Confirmation
  const [pendingDeleteGroupId, setPendingDeleteGroupId] = useState<string | null>(null);

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    setGroupError(null);
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    if (
      modifierGroups.some((g) => g.name.toLowerCase() === trimmed.toLowerCase())
    ) {
      setGroupError(`A modifier group named "${trimmed}" already exists.`);
      return;
    }

    const newGroup: ModifierGroup = {
      id: `grp-${Date.now()}`,
      name: trimmed,
      selectionType: newGroupType,
      options: [],
    };
    onChangeModifierGroups([...modifierGroups, newGroup]);
    setNewGroupName('');
    setNewGroupType('single');
  };

  const handleUpdateGroup = (groupId: string, patch: Partial<ModifierGroup>) => {
    onChangeModifierGroups(
      modifierGroups.map((g) => {
        if (g.id !== groupId) return g;
        const updated = { ...g, ...patch };
        if (
          updated.selectionType === 'single' &&
          updated.options.length > 0 &&
          !updated.options.some((o) => o.id === updated.defaultOptionId)
        ) {
          updated.defaultOptionId = updated.options[0].id;
        }
        return updated;
      })
    );
  };

  const handleMoveGroup = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= modifierGroups.length) return;
    const copy = [...modifierGroups];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChangeModifierGroups(copy);
  };

  const handleDeleteGroup = (groupId: string) => {
    onChangeModifierGroups(modifierGroups.filter((g) => g.id !== groupId));
    setPendingDeleteGroupId(null);
  };

  const getDraft = (groupId: string) =>
    optionDrafts[groupId] || { label: '', priceDelta: '0' };

  const setDraft = (
    groupId: string,
    patch: Partial<{ label: string; priceDelta: string }>
  ) => {
    const current = getDraft(groupId);
    setOptionDrafts((prev) => ({
      ...prev,
      [groupId]: { ...current, ...patch },
    }));
  };

  const handleAddOption = (e: React.FormEvent, groupId: string) => {
    e.preventDefault();
    const draft = getDraft(groupId);
    const trimmedLabel = draft.label.trim();
    if (!trimmedLabel) return;
    const parsedDelta = parseFloat(draft.priceDelta);
    const priceDelta = isNaN(parsedDelta) ? 0 : Math.round(parsedDelta);

    const newOpt: ModifierOption = {
      id: `opt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: trimmedLabel,
      priceDelta,
    };

    onChangeModifierGroups(
      modifierGroups.map((g) => {
        if (g.id !== groupId) return g;
        const nextOptions = [...g.options, newOpt];
        return {
          ...g,
          options: nextOptions,
          defaultOptionId:
            g.selectionType === 'single' && !g.defaultOptionId
              ? newOpt.id
              : g.defaultOptionId,
        };
      })
    );

    setDraft(groupId, { label: '', priceDelta: '0' });
  };

  const handleUpdateOption = (
    groupId: string,
    optionId: string,
    patch: Partial<ModifierOption>
  ) => {
    onChangeModifierGroups(
      modifierGroups.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          options: g.options.map((o) =>
            o.id === optionId ? { ...o, ...patch } : o
          ),
        };
      })
    );
  };

  const handleDeleteOption = (groupId: string, optionId: string) => {
    onChangeModifierGroups(
      modifierGroups.map((g) => {
        if (g.id !== groupId) return g;
        const nextOptions = g.options.filter((o) => o.id !== optionId);
        const nextDefault =
          g.defaultOptionId === optionId
            ? nextOptions[0]?.id
            : g.defaultOptionId;
        return {
          ...g,
          options: nextOptions,
          defaultOptionId: nextDefault,
        };
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* Add New Modifier Group Card */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-800 shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              Customizable Modifiers & Pricing (IQD)
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Edit every modifier group, option name, default choice, and IQD price adjustment shown when customizing items or quick-adding orders.
            </p>
          </div>
        </div>

        {groupError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {groupError}
          </div>
        )}

        <form
          onSubmit={handleAddGroup}
          className="flex flex-col sm:flex-row gap-3 pt-1"
        >
          <input
            type="text"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="New modifier group (e.g., Syrups, Extras, Sauces, Bread)..."
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
          />

          <select
            value={newGroupType}
            onChange={(e) =>
              setNewGroupType(e.target.value as 'single' | 'multi')
            }
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-amber-700 focus:outline-none sm:w-52"
          >
            <option value="single">Single choice (pick 1)</option>
            <option value="multi">Multiple choice (add-ons)</option>
          </select>

          <button
            type="submit"
            disabled={!newGroupName.trim()}
            className="px-4 py-2 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 disabled:opacity-40 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Group</span>
          </button>
        </form>
      </div>

      {/* Existing Modifier Groups */}
      {modifierGroups.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center space-y-2">
          <h3 className="text-base font-bold text-zinc-900">
            No Modifier Groups Configured
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Add a group above (such as Size, Milk, Syrups, or Extras) to customize item options and pricing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          {modifierGroups.map((group, idx) => {
            const draft = getDraft(group.id);
            const isPendingDelete = pendingDeleteGroupId === group.id;

            return (
              <div
                key={group.id}
                className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
              >
                {/* Group Header */}
                <div className="p-4 bg-[#FAF8F5] border-b border-zinc-200 space-y-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={group.name}
                      onChange={(e) =>
                        handleUpdateGroup(group.id, { name: e.target.value })
                      }
                      aria-label="Modifier group name"
                      className="flex-1 min-w-0 rounded-lg border border-transparent hover:border-zinc-300 focus:border-amber-700 bg-transparent focus:bg-white px-2 py-1 -ml-2 text-base font-bold text-zinc-900 focus:outline-none transition-colors"
                    />

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveGroup(idx, -1)}
                        className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-30 disabled:hover:bg-transparent"
                        aria-label="Move group up"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === modifierGroups.length - 1}
                        onClick={() => handleMoveGroup(idx, 1)}
                        className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 disabled:opacity-30 disabled:hover:bg-transparent"
                        aria-label="Move group down"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteGroupId(group.id)}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        aria-label={`Delete ${group.name} group`}
                        title="Delete group"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-lg bg-zinc-200/70 p-0.5 text-[11px] font-medium">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateGroup(group.id, { selectionType: 'single' })
                        }
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          group.selectionType === 'single'
                            ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        Single Choice
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateGroup(group.id, { selectionType: 'multi' })
                        }
                        className={`px-2.5 py-1 rounded-md transition-colors ${
                          group.selectionType === 'multi'
                            ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        Multiple Choice
                      </button>
                    </div>

                    <span className="text-[11px] text-zinc-500">
                      {group.options.length}{' '}
                      {group.options.length === 1 ? 'option' : 'options'}
                    </span>
                  </div>

                  {isPendingDelete && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200 text-xs">
                      <span className="text-zinc-700">
                        Delete <strong>{group.name}</strong> and its options?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteGroup(group.id)}
                          className="px-2.5 py-1 rounded-md bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700"
                        >
                          Yes, delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteGroupId(null)}
                          className="px-2.5 py-1 rounded-md border border-zinc-300 bg-white text-zinc-700 text-[11px] font-medium hover:bg-zinc-100"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Options List */}
                <div className="divide-y divide-zinc-100">
                  {group.options.length === 0 ? (
                    <div className="px-4 py-5 text-center text-xs text-zinc-400">
                      No options yet. Add your first option below.
                    </div>
                  ) : (
                    group.options.map((opt) => {
                      const isDefault =
                        group.selectionType === 'single' &&
                        group.defaultOptionId === opt.id;

                      return (
                        <div
                          key={opt.id}
                          className="px-4 py-2.5 flex items-center gap-2.5 hover:bg-zinc-50/70 transition-colors"
                        >
                          {/* Option Label */}
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              handleUpdateOption(group.id, opt.id, {
                                label: e.target.value,
                              })
                            }
                            aria-label="Option label"
                            className="flex-1 min-w-0 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 focus:border-amber-700 focus:outline-none"
                          />

                          {/* Price Delta in IQD (supports negative, zero, positive) */}
                          <div className="flex items-center border border-zinc-200 rounded-md bg-white px-2 py-1 shrink-0">
                            <input
                              type="number"
                              step="250"
                              value={opt.priceDelta}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === '' || raw === '-') return;
                                const val = parseFloat(raw);
                                if (!isNaN(val)) {
                                  handleUpdateOption(group.id, opt.id, {
                                    priceDelta: Math.round(val),
                                  });
                                }
                              }}
                              aria-label={`${opt.label} price adjustment in IQD`}
                              title="Use 0 for base price, positive to add, or negative (e.g. -500) to discount"
                              className="w-16 text-xs font-mono tabular-nums font-semibold text-zinc-900 text-right focus:outline-none"
                            />
                            <span className="text-[10px] font-mono text-zinc-400 ml-1">
                              IQD
                            </span>
                          </div>

                          {/* Default Selector (Single choice only) */}
                          {group.selectionType === 'single' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateGroup(group.id, {
                                  defaultOptionId: opt.id,
                                })
                              }
                              className={`px-2 py-1.5 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                                isDefault
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold'
                                  : 'border-zinc-200 bg-white text-zinc-500 hover:text-zinc-900'
                              }`}
                              title="Default choice used when quick-adding"
                            >
                              {isDefault && <Check className="w-3 h-3" />}
                              <span>{isDefault ? 'Default' : 'Set'}</span>
                            </button>
                          )}

                          {/* Delete Option */}
                          <button
                            type="button"
                            onClick={() => handleDeleteOption(group.id, opt.id)}
                            className="p-1.5 text-zinc-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors shrink-0"
                            aria-label={`Remove ${opt.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Option Row */}
                <form
                  onSubmit={(e) => handleAddOption(e, group.id)}
                  className="p-3 bg-zinc-50 border-t border-zinc-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={draft.label}
                    onChange={(e) =>
                      setDraft(group.id, { label: e.target.value })
                    }
                    placeholder="Add option name..."
                    className="flex-1 min-w-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                  />
                  <div className="flex items-center border border-zinc-300 rounded-lg bg-white px-2 py-1.5 shrink-0">
                    <input
                      type="number"
                      step="250"
                      value={draft.priceDelta}
                      onChange={(e) =>
                        setDraft(group.id, { priceDelta: e.target.value })
                      }
                      placeholder="0"
                      title="Price change in IQD (0 = included, 1000 = +1,000 IQD, -500 = -500 IQD)"
                      className="w-16 text-xs font-mono tabular-nums text-zinc-900 text-right focus:outline-none"
                    />
                    <span className="text-[10px] font-mono text-zinc-400 ml-1">
                      IQD
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={!draft.label.trim()}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                {/* Live Summary Hint */}
                {group.options.length > 0 && (
                  <div className="px-4 py-2 bg-white border-t border-zinc-100 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-zinc-400">
                    <span>Preview:</span>
                    {group.options.slice(0, 4).map((o) => (
                      <span key={o.id} className="font-mono">
                        {o.label} ({formatPriceDeltaIQD(o.priceDelta)})
                      </span>
                    ))}
                    {group.options.length > 4 && (
                      <span>+{group.options.length - 4} more</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] px-4 py-3 text-xs text-zinc-600">
        <strong>Pricing tip:</strong> Enter <span className="font-mono">0</span> for included options, a positive number (like <span className="font-mono">1000</span>) for add-ons, or a negative number (like <span className="font-mono">-500</span>) for smaller-size discounts.
      </div>
    </div>
  );
};
