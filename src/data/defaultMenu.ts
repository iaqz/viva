import {
  MenuItem,
  CafeSettings,
  CompletedOrder,
  ModifierGroup,
  ItemModifiers,
} from '../types';

export const formatIQD = (amount: number): string => {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('en-US')} IQD`;
};

export const formatPriceDeltaIQD = (delta: number): string => {
  const rounded = Math.round(delta);
  if (rounded === 0) return 'Base';
  if (rounded > 0) return `+${rounded.toLocaleString('en-US')} IQD`;
  return `-${Math.abs(rounded).toLocaleString('en-US')} IQD`;
};

// Editable starter sections (users can rename, delete, or add any sections)
export const DEFAULT_MENU_CATEGORIES: string[] = [
  'Espresso & Hot',
  'Iced & Specialty',
];

// Start with an empty menu so the cashier can add their own items
export const DEFAULT_MENU_ITEMS: MenuItem[] = [];

export const DEFAULT_CAFE_SETTINGS: CafeSettings = {
  cafeName: 'CAFE COUNTER',
  cafeAddress: 'Cashier Station #01',
  cafePhone: '',
  receiptFooter: 'Thank you for your visit!',
  taxRatePercent: 0,
  paperWidth: '80mm',
  spreadsheetId: '',
  spreadsheetTitle: '',
  spreadsheetUrl: '',
  autoSyncOnCheckout: true,
  sheetSyncUrl: '',
  pinLockEnabled: false,
  pinCode: '1234',
};

// Start with empty orders
export const INITIAL_SAMPLE_ORDERS: CompletedOrder[] = [];

// Editable starter modifier groups (all groups, options, defaults, and IQD prices can be edited)
export const DEFAULT_MODIFIER_GROUPS: ModifierGroup[] = [
  {
    id: 'grp-size',
    name: 'Cup Size',
    selectionType: 'single',
    defaultOptionId: 'opt-size-regular',
    options: [
      { id: 'opt-size-small', label: 'Small', priceDelta: -500 },
      { id: 'opt-size-regular', label: 'Regular', priceDelta: 0 },
      { id: 'opt-size-large', label: 'Large', priceDelta: 1000 },
    ],
  },
  {
    id: 'grp-temp',
    name: 'Temperature & Ice Level',
    selectionType: 'single',
    defaultOptionId: 'opt-temp-hot',
    options: [
      { id: 'opt-temp-hot', label: 'Hot', priceDelta: 0 },
      { id: 'opt-temp-extra-hot', label: 'Extra Hot', priceDelta: 0 },
      { id: 'opt-temp-reg-ice', label: 'Regular Ice', priceDelta: 0 },
      { id: 'opt-temp-less-ice', label: 'Less Ice', priceDelta: 0 },
      { id: 'opt-temp-no-ice', label: 'No Ice', priceDelta: 0 },
    ],
  },
  {
    id: 'grp-milk',
    name: 'Milk Selection',
    selectionType: 'single',
    defaultOptionId: 'opt-milk-whole',
    options: [
      { id: 'opt-milk-whole', label: 'Whole Milk', priceDelta: 0 },
      { id: 'opt-milk-oat', label: 'Oat Milk', priceDelta: 1000 },
      { id: 'opt-milk-almond', label: 'Almond Milk', priceDelta: 1000 },
      { id: 'opt-milk-soy', label: 'Soy Milk', priceDelta: 1000 },
      { id: 'opt-milk-skim', label: 'Skim Milk', priceDelta: 0 },
      { id: 'opt-milk-none', label: 'No Milk', priceDelta: 0 },
    ],
  },
  {
    id: 'grp-sweetness',
    name: 'Sweetness Level',
    selectionType: 'single',
    defaultOptionId: 'opt-sweet-100',
    options: [
      { id: 'opt-sweet-100', label: 'Regular (100%)', priceDelta: 0 },
      { id: 'opt-sweet-70', label: 'Less Sweet (70%)', priceDelta: 0 },
      { id: 'opt-sweet-50', label: 'Half Sweet (50%)', priceDelta: 0 },
      { id: 'opt-sweet-0', label: 'Unsweetened (0%)', priceDelta: 0 },
    ],
  },
];

// Build default modifiers for 1-tap quick-add from active modifier groups
export function buildDefaultModifiers(
  groups: ModifierGroup[],
  defaultTemp?: string
): { modifiers: ItemModifiers; modifierExtra: number } {
  const selections = groups
    .filter((g) => g.selectionType === 'single' && g.options.length > 0)
    .map((g) => {
      let chosen =
        g.options.find((o) => o.id === g.defaultOptionId) || g.options[0];
      // Respect item-level Hot/Iced preference if a matching option exists
      if (defaultTemp) {
        const tempMatch = g.options.find(
          (o) => o.label.toLowerCase() === defaultTemp.toLowerCase()
        );
        if (tempMatch) chosen = tempMatch;
      }
      return {
        groupId: g.id,
        groupName: g.name,
        optionId: chosen.id,
        label: chosen.label,
        priceDelta: chosen.priceDelta,
      };
    });

  const modifierExtra = selections.reduce((sum, s) => sum + s.priceDelta, 0);
  return {
    modifiers: { selections, notes: '' },
    modifierExtra,
  };
}

// Format modifier labels for tickets, receipts, and Google Sheets (supports legacy orders)
export function getModifierLabels(modifiers?: ItemModifiers): string[] {
  if (!modifiers) return [];
  if (modifiers.selections && modifiers.selections.length > 0) {
    return modifiers.selections.map((s) => s.label);
  }
  const legacy: string[] = [];
  if (modifiers.size) legacy.push(modifiers.size);
  if (modifiers.iceTemp) legacy.push(modifiers.iceTemp);
  if (modifiers.milk) legacy.push(modifiers.milk);
  if (modifiers.sweetness) legacy.push(modifiers.sweetness);
  return legacy;
}

// Stable deduplication key for matching identical customized items in the active ticket
export function getModifierSignature(
  modifiers?: ItemModifiers,
  itemNotes?: string
): string {
  if (!modifiers) return itemNotes || '';
  if (modifiers.selections && modifiers.selections.length > 0) {
    const selSig = modifiers.selections
      .map((s) => `${s.groupId}:${s.optionId}`)
      .sort()
      .join('|');
    return `${selSig}|note:${modifiers.notes || ''}`;
  }
  return `${modifiers.size || ''}|${modifiers.milk || ''}|${modifiers.sweetness || ''}|${modifiers.iceTemp || ''}|${modifiers.notes || ''}`;
}
