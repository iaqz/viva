export type MenuCategory = string;

export type DrinkSize = string;
export type MilkOption = string;
export type SweetnessLevel = string;
export type IceTempOption = string;

export interface ModifierOption {
  id: string;
  label: string;
  priceDelta: number; // IQD adjustment: positive (+1000), zero (0), or negative (-500)
}

export interface ModifierGroup {
  id: string;
  name: string;
  selectionType: 'single' | 'multi';
  defaultOptionId?: string;
  options: ModifierOption[];
}

export interface SelectedModifierEntry {
  groupId: string;
  groupName: string;
  optionId: string;
  label: string;
  priceDelta: number;
}

export interface ItemModifiers {
  selections?: SelectedModifierEntry[];
  // Legacy fields kept optional so previously saved orders continue to render
  size?: DrinkSize;
  milk?: MilkOption;
  sweetness?: SweetnessLevel;
  iceTemp?: IceTempOption;
  notes: string;
}

export type MenuSortMode =
  | 'default'
  | 'original'
  | 'price-asc'
  | 'price-desc'
  | 'name-asc'
  | 'name-desc';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  subsection?: string;
  price: number;
  description: string;
  hasModifiers: boolean;
  defaultTemp?: IceTempOption;
  available: boolean;
  sortOrder?: number;
}

export interface OrderItem {
  lineId: string;
  menuItemId: string;
  name: string;
  category: MenuCategory;
  subsection?: string;
  basePrice: number;
  modifierExtra: number;
  unitPrice: number;
  quantity: number;
  modifiers?: ItemModifiers;
  itemNotes?: string;
}

export type OrderType = 'Dine-In' | 'Takeaway';
export type PaymentMethod = 'Cash' | 'Card';

export interface CompletedOrder {
  id: string;
  orderNumber: number;
  createdAt: string; // ISO string
  orderType: OrderType;
  customerLabel: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountTendered: number;
  changeDue: number;
  syncedToSheets: boolean;
}

export interface CafeSettings {
  cafeName: string;
  cafeAddress: string;
  cafePhone: string;
  receiptFooter: string;
  taxRatePercent: number;
  paperWidth: '58mm' | '80mm';
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  autoSyncOnCheckout: boolean;
  sheetSyncUrl?: string;
  pinLockEnabled?: boolean;
  pinCode?: string;
}
