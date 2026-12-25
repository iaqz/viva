import React, { useMemo, useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Check,
  ArrowLeft,
  Pencil,
  X,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from 'lucide-react';
import {
  MenuItem,
  MenuSortMode,
  IceTempOption,
  ModifierGroup,
  CompletedOrder,
  CafeSettings,
} from '../types';
import { MENU_SORT_OPTIONS, sortMenuItems } from '../utils/menuSort';
import { ModifierManagerPanel } from './ModifierManagerPanel';
import {
  BackupRestoreControls,
  CafeBackupPayload,
  RestoreMode,
} from './BackupRestoreControls';

interface MenuManagerViewProps {
  menuItems: MenuItem[];
  categories: string[];
  modifierGroups: ModifierGroup[];
  orders: CompletedOrder[];
  settings: CafeSettings;
  nextOrderNumber: number;
  menuSortMode: MenuSortMode;
  onChangeMenuSortMode: (mode: MenuSortMode) => void;
  onMoveMenuItem: (
    itemId: string,
    direction: 'up' | 'down',
    displayedIds: string[]
  ) => void;
  onRestoreBackup: (payload: CafeBackupPayload, mode: RestoreMode) => void;
  onChangeModifierGroups: (next: ModifierGroup[]) => void;
  onAddCategory: (name: string) => boolean;
  onRenameCategory: (oldName: string, newName: string) => boolean;
  onDeleteCategory: (name: string, mode: 'move' | 'delete-items') => void;
  onAddMenuItem: (item: MenuItem) => void;
  onUpdateMenuItem: (item: MenuItem) => void;
  onDeleteMenuItem: (id: string) => void;
  onBackToRegister: () => void;
}

export const MenuManagerView: React.FC<MenuManagerViewProps> = ({
  menuItems,
  categories,
  modifierGroups,
  orders,
  settings,
  nextOrderNumber,
  menuSortMode,
  onChangeMenuSortMode,
  onMoveMenuItem,
  onRestoreBackup,
  onChangeModifierGroups,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddMenuItem,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onBackToRegister,
}) => {
  const [subTab, setSubTab] = useState<'items' | 'modifiers'>('items');
  // Add Item Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(categories[0] || '');
  const [addingInlineSection, setAddingInlineSection] = useState(
    categories.length === 0
  );
  const [inlineSectionName, setInlineSectionName] = useState('');
  const [subsection, setSubsection] = useState('');
  const [price, setPrice] = useState('');
  const [sortOrderInput, setSortOrderInput] = useState('');
  const [description, setDescription] = useState('');
  const [hasModifiers, setHasModifiers] = useState(true);
  const [defaultTemp, setDefaultTemp] = useState<IceTempOption>('Hot');
  const [formError, setFormError] = useState<string | null>(null);

  // Sections Manager State
  const [newSectionInput, setNewSectionInput] = useState('');
  const [sectionError, setSectionError] = useState<string | null>(null);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editingSectionValue, setEditingSectionValue] = useState('');
  const [pendingDeleteSection, setPendingDeleteSection] = useState<string | null>(null);

  // Catalog Filter State
  const [filterCat, setFilterCat] = useState<string>('All');
  const [filterSub, setFilterSub] = useState<string>('All');

  // Inline Edit Existing Item State
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemDraft, setEditItemDraft] = useState<{
    name: string;
    category: string;
    subsection: string;
    description: string;
    sortOrder: string;
    hasModifiers: boolean;
    defaultTemp: IceTempOption;
  } | null>(null);

  // Keep selected category synced if sections are renamed/deleted
  useEffect(() => {
    if (categories.length === 0) {
      setCategory('');
      setAddingInlineSection(true);
    } else if (!categories.includes(category)) {
      setCategory(categories[0]);
      setAddingInlineSection(false);
    }
  }, [categories, category]);

  useEffect(() => {
    if (filterCat !== 'All' && !categories.includes(filterCat)) {
      setFilterCat('All');
      setFilterSub('All');
    }
  }, [categories, filterCat]);

  const activeCategoryForForm = addingInlineSection
    ? inlineSectionName.trim()
    : category;

  // Suggest existing subsections inside the chosen section
  const existingSubsectionsForForm = useMemo(() => {
    const subs = new Set<string>();
    menuItems.forEach((item) => {
      if (
        item.subsection &&
        (!activeCategoryForForm || item.category === activeCategoryForForm)
      ) {
        subs.add(item.subsection);
      }
    });
    return Array.from(subs).sort((a, b) => a.localeCompare(b));
  }, [menuItems, activeCategoryForForm]);

  const availableSubsectionsForFilter = useMemo(() => {
    const subs = new Set<string>();
    menuItems.forEach((item) => {
      if (
        item.subsection &&
        (filterCat === 'All' || item.category === filterCat)
      ) {
        subs.add(item.subsection);
      }
    });
    return Array.from(subs).sort((a, b) => a.localeCompare(b));
  }, [menuItems, filterCat]);

  useEffect(() => {
    if (filterSub !== 'All' && !availableSubsectionsForFilter.includes(filterSub)) {
      setFilterSub('All');
    }
  }, [availableSubsectionsForFilter, filterSub]);

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const numericPrice = price.trim() === '' ? 0 : parseFloat(price);
    if (!trimmedName || isNaN(numericPrice) || numericPrice < 0) return;

    let finalCategory = category;
    if (addingInlineSection || !finalCategory) {
      const createdName = inlineSectionName.trim();
      if (!createdName) {
        setFormError('Please enter a section name or choose an existing one.');
        return;
      }
      const existingMatch = categories.find(
        (c) => c.toLowerCase() === createdName.toLowerCase()
      );
      if (existingMatch) {
        finalCategory = existingMatch;
      } else {
        onAddCategory(createdName);
        finalCategory = createdName;
      }
      setCategory(finalCategory);
      setInlineSectionName('');
      setAddingInlineSection(false);
    }

    const parsedSort = sortOrderInput.trim() === '' ? undefined : parseInt(sortOrderInput, 10);
    const newItem: MenuItem = {
      id: `item-${Date.now()}`,
      name: trimmedName,
      category: finalCategory,
      subsection: subsection.trim() || undefined,
      price: Math.round(numericPrice),
      description: description.trim(),
      hasModifiers,
      defaultTemp: hasModifiers ? defaultTemp : undefined,
      available: true,
      sortOrder: parsedSort !== undefined && !isNaN(parsedSort) ? parsedSort : undefined,
    };

    onAddMenuItem(newItem);
    setName('');
    setDescription('');
    setPrice('');
    setSortOrderInput('');
  };

  const handleAddSectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSectionError(null);
    const trimmed = newSectionInput.trim();
    if (!trimmed) return;
    const added = onAddCategory(trimmed);
    if (!added) {
      setSectionError(`"${trimmed}" already exists.`);
      return;
    }
    setCategory(trimmed);
    setAddingInlineSection(false);
    setNewSectionInput('');
  };

  const handleStartRename = (sec: string) => {
    setSectionError(null);
    setPendingDeleteSection(null);
    setEditingSection(sec);
    setEditingSectionValue(sec);
  };

  const handleConfirmRename = (oldName: string) => {
    setSectionError(null);
    const trimmed = editingSectionValue.trim();
    if (!trimmed) {
      setSectionError('Section name cannot be empty.');
      return;
    }
    if (trimmed === oldName) {
      setEditingSection(null);
      return;
    }
    const ok = onRenameCategory(oldName, trimmed);
    if (!ok) {
      setSectionError(`A section named "${trimmed}" already exists.`);
      return;
    }
    if (category === oldName) setCategory(trimmed);
    if (filterCat === oldName) setFilterCat(trimmed);
    setEditingSection(null);
  };

  const handleRequestDeleteSection = (sec: string) => {
    setSectionError(null);
    setEditingSection(null);
    const count = menuItems.filter((i) => i.category === sec).length;
    if (count === 0) {
      onDeleteCategory(sec, 'delete-items');
      setPendingDeleteSection(null);
    } else {
      setPendingDeleteSection(sec);
    }
  };

  const handleStartEditItem = (item: MenuItem) => {
    setEditingItemId(item.id);
    setEditItemDraft({
      name: item.name,
      category: item.category,
      subsection: item.subsection || '',
      description: item.description,
      sortOrder: typeof item.sortOrder === 'number' ? String(item.sortOrder) : '',
      hasModifiers: item.hasModifiers,
      defaultTemp: item.defaultTemp || 'Hot',
    });
  };

  const handleSaveEditItem = (original: MenuItem) => {
    if (!editItemDraft || !editItemDraft.name.trim()) return;
    const nextCat = editItemDraft.category.trim() || original.category;
    if (!categories.some((c) => c.toLowerCase() === nextCat.toLowerCase())) {
      onAddCategory(nextCat);
    }
    const parsedSort =
      editItemDraft.sortOrder.trim() === ''
        ? undefined
        : parseInt(editItemDraft.sortOrder, 10);
    onUpdateMenuItem({
      ...original,
      name: editItemDraft.name.trim(),
      category: nextCat,
      subsection: editItemDraft.subsection.trim() || undefined,
      description: editItemDraft.description.trim(),
      sortOrder:
        parsedSort !== undefined && !isNaN(parsedSort) ? parsedSort : undefined,
      hasModifiers: editItemDraft.hasModifiers,
      defaultTemp: editItemDraft.hasModifiers ? editItemDraft.defaultTemp : undefined,
    });
    setEditingItemId(null);
    setEditItemDraft(null);
  };

  const filteredItems = useMemo(() => {
    const filtered = menuItems.filter((i) => {
      const matchCat = filterCat === 'All' || i.category === filterCat;
      const matchSub =
        filterSub === 'All' || (i.subsection || '') === filterSub;
      return matchCat && matchSub;
    });
    return sortMenuItems(filtered, menuSortMode);
  }, [menuItems, filterCat, filterSub, menuSortMode]);

  const canManualReorder = menuSortMode === 'default' || menuSortMode === 'original';
  const displayedIds = useMemo(
    () => filteredItems.map((i) => i.id),
    [filteredItems]
  );

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-6">
      {/* Sub-Navigation: Items & Sections vs Customize Modifiers */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToRegister}
            className="p-2 text-zinc-700 hover:text-zinc-900 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 transition-colors shrink-0"
            aria-label="Back to cashier register"
            title="Back to cashier register"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center gap-1 p-1 bg-zinc-200/80 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('items')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'items'
                  ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Items & Sections ({menuItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('modifiers')}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                subTab === 'modifiers'
                  ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-800" />
              <span>Customize Modifiers ({modifierGroups.length})</span>
            </button>
          </div>
        </div>

        <BackupRestoreControls
          variant="bar"
          menuItems={menuItems}
          categories={categories}
          modifierGroups={modifierGroups}
          orders={orders}
          settings={settings}
          nextOrderNumber={nextOrderNumber}
          onRestoreBackup={onRestoreBackup}
        />
      </div>

      {subTab === 'modifiers' ? (
        <ModifierManagerPanel
          modifierGroups={modifierGroups}
          onChangeModifierGroups={onChangeModifierGroups}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Add New Item Form */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6">
            <div>
              <h2 className="text-lg font-bold text-zinc-900">Add Menu Item (IQD)</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Add items to any section or create a new section and optional subsection right here.
              </p>
            </div>

        <form onSubmit={handleCreateItem} className="mt-5 space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Item Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Spanish Latte, Club Sandwich, Fresh Orange..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Section
                </label>
                {categories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setAddingInlineSection((prev) => !prev);
                      setInlineSectionName('');
                    }}
                    className="text-[11px] font-semibold text-amber-800 hover:underline"
                  >
                    {addingInlineSection ? 'Use existing' : '+ New section'}
                  </button>
                )}
              </div>

              {addingInlineSection ? (
                <input
                  type="text"
                  value={inlineSectionName}
                  onChange={(e) => setInlineSectionName(e.target.value)}
                  placeholder="e.g., Sandwiches, Juices..."
                  className="w-full rounded-lg border border-amber-700 bg-amber-50/20 px-3 py-2 text-sm text-zinc-900 focus:outline-none"
                />
              ) : (
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 bg-white focus:border-amber-700 focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Price (IQD)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono tabular-nums text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Subsection (Optional)
              </label>
              <input
                type="text"
                list="subsection-suggestions"
                value={subsection}
                onChange={(e) => setSubsection(e.target.value)}
                placeholder="e.g., Lattes, Classic Espresso, Cold Brew..."
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
              <datalist id="subsection-suggestions">
                {existingSubsectionsForForm.map((sub) => (
                  <option key={sub} value={sub} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Sort # (Optional)
              </label>
              <input
                type="number"
                step="1"
                value={sortOrderInput}
                onChange={(e) => setSortOrderInput(e.target.value)}
                placeholder="Auto"
                title="Custom position number (1 appears first on Default sort)"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono tabular-nums text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Double espresso with sweet condensed milk"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div className="pt-1 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasModifiers}
                  onChange={(e) => setHasModifiers(e.target.checked)}
                  className="w-4 h-4 rounded border-zinc-300 text-amber-700 focus:ring-amber-700"
                />
                <span className="text-xs font-medium text-zinc-800">
                  Enable customizable modifiers
                </span>
              </label>
              <button
                type="button"
                onClick={() => setSubTab('modifiers')}
                className="text-[11px] font-semibold text-amber-800 hover:underline whitespace-nowrap"
              >
                Edit modifiers
              </button>
            </div>

            {hasModifiers && (
              <div className="flex items-center gap-2 pl-6">
                <span className="text-[11px] font-medium text-zinc-500">
                  Default temp:
                </span>
                {(['Hot', 'Regular Ice'] as const).map((temp) => (
                  <button
                    key={temp}
                    type="button"
                    onClick={() => setDefaultTemp(temp)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                      defaultTemp === temp
                        ? 'border-amber-700 bg-amber-50 text-amber-900 font-semibold'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    {temp === 'Regular Ice' ? 'Iced' : 'Hot'}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onBackToRegister}
              className="px-4 py-2.5 rounded-lg border border-zinc-300 text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-lg bg-amber-700 text-white text-sm font-semibold hover:bg-amber-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Item to Register</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Column: Manage Sections + Active Menu Catalog */}
      <div className="lg:col-span-7 space-y-5">
        {/* Manage Sections Card */}
        <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-900">
                Menu Sections ({categories.length})
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Add, rename, or remove sections shown on your cashier register.
              </p>
            </div>
          </div>

          {sectionError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {sectionError}
            </div>
          )}

          {/* Add Section Form */}
          <form onSubmit={handleAddSectionSubmit} className="flex gap-2">
            <input
              type="text"
              value={newSectionInput}
              onChange={(e) => setNewSectionInput(e.target.value)}
              placeholder="New section name (e.g., Fresh Juices, Food, Hookah)..."
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newSectionInput.trim()}
              className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Section</span>
            </button>
          </form>

          {/* Existing Sections List */}
          {categories.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 bg-[#FAF8F5] px-4 py-5 text-center text-xs text-zinc-500">
              No sections yet. Add your first section above.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden">
              {categories.map((sec) => {
                const count = menuItems.filter((i) => i.category === sec).length;
                const isEditing = editingSection === sec;
                const isPendingDelete = pendingDeleteSection === sec;
                const otherSection = categories.find((c) => c !== sec);

                return (
                  <div key={sec} className="px-3.5 py-2.5 bg-white">
                    <div className="flex items-center justify-between gap-3">
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingSectionValue}
                            onChange={(e) => setEditingSectionValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleConfirmRename(sec);
                              } else if (e.key === 'Escape') {
                                setEditingSection(null);
                              }
                            }}
                            className="flex-1 rounded-md border border-amber-700 px-2.5 py-1 text-xs font-semibold text-zinc-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmRename(sec)}
                            className="p-1.5 rounded-md bg-emerald-700 text-white hover:bg-emerald-800"
                            aria-label="Save section name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSection(null)}
                            className="p-1.5 rounded-md border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                            aria-label="Cancel rename"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="text-sm font-semibold text-zinc-900 truncate">
                              {sec}
                            </span>
                            <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                              {count} {count === 1 ? 'item' : 'items'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartRename(sec)}
                              className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-colors"
                              aria-label={`Rename ${sec}`}
                              title="Rename section"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestDeleteSection(sec)}
                              className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              aria-label={`Delete ${sec}`}
                              title="Delete section"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {isPendingDelete && (
                      <div className="mt-2 pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-zinc-600">
                          Contains <strong>{count}</strong> {count === 1 ? 'item' : 'items'}:
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {otherSection && (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCategory(sec, 'move');
                                setPendingDeleteSection(null);
                              }}
                              className="px-2.5 py-1 rounded-md bg-zinc-900 text-white text-[11px] font-semibold hover:bg-zinc-800"
                            >
                              Move to {otherSection}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCategory(sec, 'delete-items');
                              setPendingDeleteSection(null);
                            }}
                            className="px-2.5 py-1 rounded-md bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700"
                          >
                            Delete items too
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteSection(null)}
                            className="px-2.5 py-1 rounded-md border border-zinc-300 text-zinc-700 text-[11px] font-medium hover:bg-zinc-100"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Menu Items Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-zinc-200 rounded-xl px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              Active Register Items ({menuItems.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Set custom order numbers (#), reorder with arrows, sort by price or name, or edit prices inline.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <label
              htmlFor="menu-manager-sort"
              className="text-xs font-medium text-zinc-600 whitespace-nowrap"
            >
              Sort:
            </label>
            <select
              id="menu-manager-sort"
              value={menuSortMode}
              onChange={(e) => onChangeMenuSortMode(e.target.value as MenuSortMode)}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-800 focus:border-amber-700 focus:outline-none"
            >
              {MENU_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic Section & Subsection Filter Tabs */}
        {menuItems.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 p-1 bg-zinc-200/70 rounded-lg max-w-full overflow-x-auto">
              {['All', ...categories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setFilterCat(cat);
                    setFilterSub('All');
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filterCat === cat
                      ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {availableSubsectionsForFilter.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-medium text-zinc-500 mr-1">
                  Subsection:
                </span>
                {['All', ...availableSubsectionsForFilter].map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setFilterSub(sub)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                      filterSub === sub
                        ? 'border-amber-700 bg-amber-50 text-amber-900 font-semibold'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Item Rows */}
        {menuItems.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center space-y-2">
            <h3 className="text-base font-bold text-zinc-900">Your Menu Is Empty</h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Use the form on the left to add your items with custom names, sections, optional subsections, and prices in IQD.
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-2">
            <p className="text-sm text-zinc-600">
              No items in this section filter yet.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterCat('All');
                setFilterSub('All');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
            >
              Show All Items
            </button>
          </div>
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-200 overflow-hidden">
            {filteredItems.map((item, itemIdx) => {
              const isEditingThis = editingItemId === item.id && editItemDraft;

              if (isEditingThis) {
                return (
                  <div key={item.id} className="p-4 bg-[#FAF8F5] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Item Name
                        </label>
                        <input
                          type="text"
                          value={editItemDraft.name}
                          onChange={(e) =>
                            setEditItemDraft({ ...editItemDraft, name: e.target.value })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Section
                        </label>
                        <select
                          value={editItemDraft.category}
                          onChange={(e) =>
                            setEditItemDraft({
                              ...editItemDraft,
                              category: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                        >
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Subsection (Optional)
                        </label>
                        <input
                          type="text"
                          value={editItemDraft.subsection}
                          onChange={(e) =>
                            setEditItemDraft({
                              ...editItemDraft,
                              subsection: e.target.value,
                            })
                          }
                          placeholder="e.g., Lattes, Sandwiches..."
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Sort # (Optional)
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={editItemDraft.sortOrder}
                          onChange={(e) =>
                            setEditItemDraft({
                              ...editItemDraft,
                              sortOrder: e.target.value,
                            })
                          }
                          placeholder="Auto"
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                          Description
                        </label>
                        <input
                          type="text"
                          value={editItemDraft.description}
                          onChange={(e) =>
                            setEditItemDraft({
                              ...editItemDraft,
                              description: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editItemDraft.hasModifiers}
                          onChange={(e) =>
                            setEditItemDraft({
                              ...editItemDraft,
                              hasModifiers: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 rounded border-zinc-300 text-amber-700"
                        />
                        <span>Drink modifiers enabled</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(null);
                            setEditItemDraft(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditItem(item)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save Changes</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/70 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {/* Inline Custom Sort Number (#) & Up/Down Reorder */}
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {canManualReorder && (
                        <div className="flex flex-col">
                          <button
                            type="button"
                            disabled={itemIdx === 0}
                            onClick={() =>
                              onMoveMenuItem(item.id, 'up', displayedIds)
                            }
                            className="p-0.5 text-zinc-400 hover:text-zinc-900 disabled:opacity-25 rounded"
                            aria-label={`Move ${item.name} up`}
                            title="Move up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={itemIdx === filteredItems.length - 1}
                            onClick={() =>
                              onMoveMenuItem(item.id, 'down', displayedIds)
                            }
                            className="p-0.5 text-zinc-400 hover:text-zinc-900 disabled:opacity-25 rounded"
                            aria-label={`Move ${item.name} down`}
                            title="Move down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <input
                        type="number"
                        step="1"
                        value={typeof item.sortOrder === 'number' ? item.sortOrder : ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (raw === '') {
                            onUpdateMenuItem({ ...item, sortOrder: undefined });
                            return;
                          }
                          const parsed = parseInt(raw, 10);
                          if (!isNaN(parsed)) {
                            onUpdateMenuItem({ ...item, sortOrder: parsed });
                          }
                        }}
                        placeholder="#"
                        title="Custom sort position number (1 shows first on Default sort)"
                        aria-label={`Sort number for ${item.name}`}
                        className="w-11 rounded-md border border-zinc-200 bg-[#FAF8F5] focus:bg-white focus:border-amber-700 focus:outline-none px-1 py-1 text-center font-mono text-xs font-semibold tabular-nums text-zinc-700 placeholder:text-zinc-400"
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-sm text-zinc-900">
                          {item.name}
                        </span>
                        <span className="text-xs text-zinc-400">·</span>
                        <span className="text-xs text-zinc-500">
                          {item.category}
                          {item.subsection && (
                            <span className="text-amber-800 font-medium">
                              {' '}
                              › {item.subsection}
                            </span>
                          )}
                        </span>
                      </div>
                      {item.description && (
                        <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                      <div className="text-[11px] text-zinc-500 mt-1">
                        {item.hasModifiers
                          ? 'Drink Modifiers Enabled'
                          : 'Direct 1-Tap Item'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                    {/* Inline Price Input in IQD */}
                    <div className="flex items-center border border-zinc-300 rounded-lg px-2.5 py-1.5 bg-white">
                      <input
                        type="number"
                        step="250"
                        min="0"
                        value={item.price}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val) && val >= 0) {
                            onUpdateMenuItem({ ...item, price: Math.round(val) });
                          }
                        }}
                        className="w-20 text-sm font-mono tabular-nums font-semibold text-zinc-900 focus:outline-none text-right"
                      />
                      <span className="text-xs text-zinc-500 font-mono ml-1.5">IQD</span>
                    </div>

                    {/* In Stock / Sold Out Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMenuItem({ ...item, available: !item.available })
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                        item.available
                          ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                          : 'border-zinc-300 bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{item.available ? 'In Stock' : 'Sold Out'}</span>
                    </button>

                    {/* Edit Item */}
                    <button
                      type="button"
                      onClick={() => handleStartEditItem(item)}
                      className="p-2 text-zinc-400 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 transition-colors"
                      aria-label={`Edit ${item.name}`}
                      title="Edit item section, subsection, or name"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {/* Delete Item */}
                    <button
                      type="button"
                      onClick={() => onDeleteMenuItem(item.id)}
                      className="p-2 text-zinc-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                      aria-label={`Remove ${item.name}`}
                      title="Delete item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
        </div>
      )}
    </div>
  );
};
