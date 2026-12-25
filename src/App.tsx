import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  SlidersHorizontal,
  Banknote,
  CreditCard,
  FileSpreadsheet,
  Check,
  UtensilsCrossed,
  ArrowUpDown,
  Settings,
  X,
  ListOrdered,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  MenuItem,
  MenuCategory,
  MenuSortMode,
  ModifierGroup,
  OrderItem,
  OrderType,
  PaymentMethod,
  ItemModifiers,
  CompletedOrder,
  CafeSettings,
} from './types';
import {
  DEFAULT_MENU_ITEMS,
  DEFAULT_MENU_CATEGORIES,
  DEFAULT_MODIFIER_GROUPS,
  DEFAULT_CAFE_SETTINGS,
  INITIAL_SAMPLE_ORDERS,
  formatIQD,
  buildDefaultModifiers,
  getModifierLabels,
  getModifierSignature,
} from './data/defaultMenu';
import {
  initAuth,
  googleSignIn,
  logoutGoogle,
  createCafeLedgerSpreadsheet,
  ensureLedgerTabsOnSpreadsheet,
  syncOrdersToGoogleSheet,
  getAccessToken,
} from './services/googleSheets';
import { ModifierModal } from './components/ModifierModal';
import { ThermalReceiptContent } from './components/ReceiptModal';
import { MenuManagerView } from './components/MenuManagerView';
import { IncomeAndSheetsView } from './components/IncomeAndSheetsView';
import { PrinterAndStoreSetupView } from './components/PrinterAndStoreSetupView';
import { CafeBackupPayload, RestoreMode } from './components/BackupRestoreControls';
import { ActiveOrdersRail } from './components/ActiveOrdersRail';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MENU_SORT_OPTIONS, sortMenuItems } from './utils/menuSort';

type ActiveTab = 'register' | 'income' | 'menu' | 'setup';

// Bumped storage version so stale demo menu items with dollar prices are cleared cleanly
const STORAGE_KEYS = {
  MENU: 'solis_cafe_menu_iqd_v2',
  CATEGORIES: 'solis_cafe_categories_iqd_v1',
  MODIFIERS: 'solis_cafe_modifiers_iqd_v1',
  ORDERS: 'solis_cafe_orders_iqd_v2',
  SETTINGS: 'solis_cafe_settings_iqd_v2',
  NEXT_ORDER_NUM: 'solis_cafe_next_order_num_iqd_v2',
};

// Separate keys for new features so existing saved data is never affected
const MENU_SORT_STORAGE_KEY = 'solis_cafe_menu_sort_v1';
const ACTIVE_ORDER_IDS_STORAGE_KEY = 'solis_cafe_active_order_ids_v1';

export default function App() {
  // Navigation
  const [activeTab, setActiveTab] = useState<ActiveTab>('register');

  // Persistent State: Menu Items (Starts clean and empty)
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MENU);
      return saved ? JSON.parse(saved) : DEFAULT_MENU_ITEMS;
    } catch {
      return DEFAULT_MENU_ITEMS;
    }
  });

  // Persistent State: Custom Menu Sections (Editable / Renamable / Deletable)
  const [categories, setCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      // Preserve any existing menu items' sections when migrating
      const fromItems: string[] = [];
      const rawMenu = localStorage.getItem(STORAGE_KEYS.MENU);
      if (rawMenu) {
        const items: MenuItem[] = JSON.parse(rawMenu);
        items.forEach((it) => {
          if (it.category && !fromItems.includes(it.category)) {
            fromItems.push(it.category);
          }
        });
      }
      const merged = [...DEFAULT_MENU_CATEGORIES];
      fromItems.forEach((c) => {
        if (!merged.some((m) => m.toLowerCase() === c.toLowerCase())) {
          merged.push(c);
        }
      });
      return merged;
    } catch {
      return DEFAULT_MENU_CATEGORIES;
    }
  });

  // Persistent State: Customizable Modifier Groups & Prices
  const [modifierGroups, setModifierGroups] = useState<ModifierGroup[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MODIFIERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return DEFAULT_MODIFIER_GROUPS;
    } catch {
      return DEFAULT_MODIFIER_GROUPS;
    }
  });

  // Persistent State: Completed Orders (Starts clean)
  const [orders, setOrders] = useState<CompletedOrder[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ORDERS);
      return saved ? JSON.parse(saved) : INITIAL_SAMPLE_ORDERS;
    } catch {
      return INITIAL_SAMPLE_ORDERS;
    }
  });

  // Persistent State: Cafe & Sheet Settings
  const [settings, setSettings] = useState<CafeSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return saved ? { ...DEFAULT_CAFE_SETTINGS, ...JSON.parse(saved) } : DEFAULT_CAFE_SETTINGS;
    } catch {
      return DEFAULT_CAFE_SETTINGS;
    }
  });

  // Next Order Counter
  const [nextOrderNumber, setNextOrderNumber] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NEXT_ORDER_NUM);
      return saved ? parseInt(saved, 10) : 101;
    } catch {
      return 101;
    }
  });

  // Persistent Menu Sort Mode
  const [menuSortMode, setMenuSortMode] = useState<MenuSortMode>(() => {
    try {
      const saved = localStorage.getItem(MENU_SORT_STORAGE_KEY) as MenuSortMode | null;
      const valid: MenuSortMode[] = [
        'default',
        'original',
        'price-asc',
        'price-desc',
        'name-asc',
        'name-desc',
      ];
      return saved && valid.includes(saved) ? saved : 'default';
    } catch {
      return 'default';
    }
  });

  // Persistent Active / Unfinished Orders Queue (FIFO order IDs)
  const [activeOrderIds, setActiveOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_ORDER_IDS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return [];
    } catch {
      return [];
    }
  });
  const [isQueueExpanded, setIsQueueExpanded] = useState<boolean>(false);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MENU, JSON.stringify(menuItems));
  }, [menuItems]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MODIFIERS, JSON.stringify(modifierGroups));
  }, [modifierGroups]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NEXT_ORDER_NUM, String(nextOrderNumber));
  }, [nextOrderNumber]);

  useEffect(() => {
    localStorage.setItem(MENU_SORT_STORAGE_KEY, menuSortMode);
  }, [menuSortMode]);

  useEffect(() => {
    localStorage.setItem(
      ACTIVE_ORDER_IDS_STORAGE_KEY,
      JSON.stringify(activeOrderIds)
    );
  }, [activeOrderIds]);

  // POS Register Active Ticket State
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');
  const [selectedSubsection, setSelectedSubsection] = useState<'All' | string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [ticketItems, setTicketItems] = useState<OrderItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('Dine-In');
  const [customerLabel, setCustomerLabel] = useState<string>('Customer #1');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [cashTenderedInput, setCashTenderedInput] = useState<string>('');

  // Modals, Direct Print Trigger & Toast Feedback
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [isOptionsOpen, setIsOptionsOpen] = useState<boolean>(false);
  const [printTargetOrder, setPrintTargetOrder] = useState<CompletedOrder | null>(null);
  const [printJobId, setPrintJobId] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Google Auth & Sheets Sync State
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);

  const ordersRef = useRef<CompletedOrder[]>(orders);
  const settingsRef = useRef<CafeSettings>(settings);
  const syncLockRef = useRef<boolean>(false);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Unified lock-guarded automatic Google Sheets sync (appends all pending unsynced orders oldest-first + refreshes Daily Income)
  const flushOrdersToSheet = useCallback(
    async (options?: {
      spreadsheetIdOverride?: string;
      ordersSnapshot?: CompletedOrder[];
      forceDailyRefresh?: boolean;
      silent?: boolean;
    }): Promise<{ syncedCount: number; error?: string }> => {
      const activeSettings = settingsRef.current;
      const targetSheetId =
        options?.spreadsheetIdOverride || activeSettings.spreadsheetId;
      if (!targetSheetId || !activeSettings.autoSyncOnCheckout) {
        return { syncedCount: 0 };
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { syncedCount: 0 };
      }
      if (syncLockRef.current) {
        return { syncedCount: 0 };
      }

      const token = await getAccessToken();
      if (!token) {
        return { syncedCount: 0 };
      }

      const allOrdersSnapshot = options?.ordersSnapshot ?? ordersRef.current;
      const pendingUnsynced = allOrdersSnapshot
        .filter((o) => !o.syncedToSheets)
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );

      if (pendingUnsynced.length === 0 && !options?.forceDailyRefresh) {
        return { syncedCount: 0 };
      }

      syncLockRef.current = true;
      if (!options?.silent) setIsSyncing(true);
      try {
        await syncOrdersToGoogleSheet(
          targetSheetId,
          pendingUnsynced,
          allOrdersSnapshot
        );
        if (pendingUnsynced.length > 0) {
          const syncedIds = new Set(pendingUnsynced.map((o) => o.id));
          setOrders((prev) =>
            prev.map((o) =>
              syncedIds.has(o.id) ? { ...o, syncedToSheets: true } : o
            )
          );
          if (!options?.silent) {
            setSyncSuccess(
              `Auto-synced ${pendingUnsynced.length} order(s) to Google Sheets.`
            );
          }
        }
        setSyncError(null);
        return { syncedCount: pendingUnsynced.length };
      } catch (err: any) {
        if (err?.message === 'AUTH_REQUIRED') {
          setNeedsAuth(true);
        }
        const msg = err?.message || 'Failed to sync orders to Google Sheet.';
        if (!options?.silent) {
          setSyncError(msg);
        }
        return { syncedCount: 0, error: msg };
      } finally {
        syncLockRef.current = false;
        if (!options?.silent) setIsSyncing(false);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (loggedInUser) => {
        setUser(loggedInUser);
        setNeedsAuth(false);
        void flushOrdersToSheet({ silent: true });
      },
      () => {
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [flushOrdersToSheet]);

  // Automatically sync pending orders when internet reconnects or in the background every 20s
  useEffect(() => {
    const handleOnline = () => {
      void flushOrdersToSheet({ silent: true });
    };
    window.addEventListener('online', handleOnline);

    const intervalId = window.setInterval(() => {
      const hasPending = ordersRef.current.some((o) => !o.syncedToSheets);
      if (hasPending && settingsRef.current.spreadsheetId && settingsRef.current.autoSyncOnCheckout) {
        void flushOrdersToSheet({ silent: true });
      }
    }, 20000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.clearInterval(intervalId);
    };
  }, [flushOrdersToSheet]);

  const printContainerRef = useRef<HTMLDivElement | null>(null);

  // Reliable direct thermal printing sized strictly to the receipt height
  useEffect(() => {
    if (printJobId === 0 || !printTargetOrder) return;
    let timerId: number | undefined;
    const rafId = requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        const el = printContainerRef.current;
        if (el) {
          el.classList.add('thermal-measure-offscreen');
          const heightPx = Math.ceil(el.getBoundingClientRect().height);
          el.classList.remove('thermal-measure-offscreen');

          if (heightPx > 0) {
            const heightMm = Math.max(35, Math.ceil((heightPx * 25.4) / 96) + 3);
            const styleId = 'thermal-page-size-style';
            let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
            if (!styleEl) {
              styleEl = document.createElement('style');
              styleEl.id = styleId;
              document.head.appendChild(styleEl);
            }
            styleEl.textContent = `@media print { @page { size: ${settings.paperWidth} ${heightMm}mm; margin: 0; } }`;
          }
        }
        window.print();
      }, 40);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [printJobId, printTargetOrder, settings.paperWidth]);

  // Auto-dismiss non-blocking print/status toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Available subsections within the currently selected section
  const availableSubsections = useMemo(() => {
    const subs = new Set<string>();
    menuItems.forEach((item) => {
      if (
        item.subsection &&
        (selectedCategory === 'All' || item.category === selectedCategory)
      ) {
        subs.add(item.subsection);
      }
    });
    return Array.from(subs).sort((a, b) => a.localeCompare(b));
  }, [menuItems, selectedCategory]);

  useEffect(() => {
    if (selectedCategory !== 'All' && !categories.includes(selectedCategory)) {
      setSelectedCategory('All');
      setSelectedSubsection('All');
    }
  }, [categories, selectedCategory]);

  useEffect(() => {
    if (
      selectedSubsection !== 'All' &&
      !availableSubsections.includes(selectedSubsection)
    ) {
      setSelectedSubsection('All');
    }
  }, [availableSubsections, selectedSubsection]);

  // Section Management Handlers
  const handleAddCategory = (rawName: string): boolean => {
    const trimmed = rawName.trim();
    if (!trimmed) return false;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      return false;
    }
    setCategories((prev) => [...prev, trimmed]);
    return true;
  };

  const handleRenameCategory = (oldName: string, rawNewName: string): boolean => {
    const trimmed = rawNewName.trim();
    if (!trimmed) return false;
    if (
      trimmed.toLowerCase() !== oldName.toLowerCase() &&
      categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())
    ) {
      return false;
    }
    setCategories((prev) => prev.map((c) => (c === oldName ? trimmed : c)));
    setMenuItems((prev) =>
      prev.map((item) =>
        item.category === oldName ? { ...item, category: trimmed } : item
      )
    );
    if (selectedCategory === oldName) {
      setSelectedCategory(trimmed);
    }
    return true;
  };

  const handleDeleteCategory = (name: string, mode: 'move' | 'delete-items') => {
    const remaining = categories.filter((c) => c !== name);
    setCategories(remaining);
    if (mode === 'move' && remaining.length > 0) {
      const fallback = remaining[0];
      setMenuItems((prev) =>
        prev.map((item) =>
          item.category === name ? { ...item, category: fallback } : item
        )
      );
    } else {
      setMenuItems((prev) => prev.filter((item) => item.category !== name));
    }
    if (selectedCategory === name) {
      setSelectedCategory('All');
      setSelectedSubsection('All');
    }
  };

  const handleDeleteOrder = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    const nextOrders = orders.filter((o) => o.id !== orderId);
    setOrders(nextOrders);
    setActiveOrderIds((prev) => prev.filter((id) => id !== orderId));
    if (target) {
      setToastMessage(`Order #${target.orderNumber} deleted from log`);
    }
    void flushOrdersToSheet({
      ordersSnapshot: nextOrders,
      forceDailyRefresh: true,
      silent: true,
    });
  };

  const handleFinishQueueTicket = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    setActiveOrderIds((prev) => {
      const next = prev.filter((id) => id !== orderId);
      if (next.length === 0) {
        setIsQueueExpanded(false);
      }
      return next;
    });
    if (target) {
      setToastMessage(`Order #${target.orderNumber} marked finished`);
    }
  };

  const handleMoveMenuItem = (
    itemId: string,
    direction: 'up' | 'down',
    displayedIds: string[]
  ) => {
    const currentIdx = displayedIds.indexOf(itemId);
    const swapIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
    if (currentIdx === -1 || swapIdx < 0 || swapIdx >= displayedIds.length) return;
    const otherId = displayedIds[swapIdx];

    setMenuItems((prev) => {
      const idxA = prev.findIndex((m) => m.id === itemId);
      const idxB = prev.findIndex((m) => m.id === otherId);
      if (idxA === -1 || idxB === -1) return prev;

      const itemA = prev[idxA];
      const itemB = prev[idxB];
      const hasA = typeof itemA.sortOrder === 'number' && !isNaN(itemA.sortOrder);
      const hasB = typeof itemB.sortOrder === 'number' && !isNaN(itemB.sortOrder);

      const next = [...prev];
      if (menuSortMode === 'default' && (hasA || hasB)) {
        if (hasA && hasB) {
          if (itemA.sortOrder === itemB.sortOrder) {
            next[idxA] = itemB;
            next[idxB] = itemA;
          } else {
            next[idxA] = { ...itemA, sortOrder: itemB.sortOrder };
            next[idxB] = { ...itemB, sortOrder: itemA.sortOrder };
          }
        } else {
          next[idxA] = itemB;
          next[idxB] = itemA;
          if (hasA && !hasB && direction === 'down') {
            next[idxB] = { ...itemA, sortOrder: undefined };
            next[idxA] = { ...itemB, sortOrder: itemA.sortOrder };
          } else if (!hasA && hasB && direction === 'up') {
            next[idxB] = { ...itemA, sortOrder: itemB.sortOrder };
            next[idxA] = { ...itemB, sortOrder: undefined };
          }
        }
      } else {
        next[idxA] = itemB;
        next[idxB] = itemA;
      }
      return next;
    });
  };

  const handleRestoreBackup = (payload: CafeBackupPayload, mode: RestoreMode) => {
    setMenuItems(payload.menuItems);
    setCategories(payload.categories);
    setModifierGroups(payload.modifierGroups);
    if (mode === 'full') {
      setOrders(payload.orders);
      setSettings(payload.settings);
      setNextOrderNumber(payload.nextOrderNumber);
      setActiveOrderIds((prev) =>
        prev.filter((id) => payload.orders.some((o) => o.id === id))
      );
    }
    setSelectedCategory('All');
    setSelectedSubsection('All');
    setToastMessage(
      mode === 'menu-only'
        ? `Restored ${payload.menuItems.length} menu items from backup`
        : `Restored full backup (${payload.menuItems.length} items, ${payload.orders.length} orders)`
    );
  };

  // Unfinished orders mapped strictly in FIFO creation order
  const activeQueueOrders = useMemo(() => {
    const byId = new Map(orders.map((o) => [o.id, o]));
    return activeOrderIds
      .map((id) => byId.get(id))
      .filter((o): o is CompletedOrder => Boolean(o));
  }, [orders, activeOrderIds]);

  // Filter & Sort Menu Items
  const visibleMenuItems = useMemo(() => {
    const filtered = menuItems.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSub =
        selectedSubsection === 'All' ||
        (item.subsection || '') === selectedSubsection;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.subsection && item.subsection.toLowerCase().includes(q));
      return matchesCat && matchesSub && matchesSearch;
    });
    return sortMenuItems(filtered, menuSortMode);
  }, [menuItems, selectedCategory, selectedSubsection, searchQuery, menuSortMode]);

  // Ticket Calculations (in whole IQD)
  const subtotal = useMemo(
    () => ticketItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [ticketItems]
  );
  const tax = useMemo(
    () => Math.round((subtotal * settings.taxRatePercent) / 100),
    [subtotal, settings.taxRatePercent]
  );
  const total = useMemo(() => subtotal + tax, [subtotal, tax]);

  const numericCashTendered = useMemo(() => {
    if (paymentMethod === 'Card') return total;
    const parsed = parseFloat(cashTenderedInput);
    if (isNaN(parsed) || parsed <= 0) return total;
    return Math.round(parsed);
  }, [paymentMethod, cashTenderedInput, total]);

  const changeDue = useMemo(() => {
    if (paymentMethod === 'Card') return 0;
    return Math.max(0, numericCashTendered - total);
  }, [paymentMethod, numericCashTendered, total]);

  const isCashInsufficient =
    paymentMethod === 'Cash' &&
    cashTenderedInput.trim() !== '' &&
    parseFloat(cashTenderedInput) < total;

  // Add Item to Ticket (1-Tap Default or from Modifier Modal)
  const addItemToTicket = (
    item: MenuItem,
    quantity: number,
    modifiers?: ItemModifiers,
    modifierExtra: number = 0,
    itemNotes: string = ''
  ) => {
    const unitPrice = Math.max(0, Math.round(item.price + modifierExtra));
    const modifierSignature = getModifierSignature(modifiers, itemNotes);

    setTicketItems((prev) => {
      const existingIndex = prev.findIndex((line) => {
        const lineSig = getModifierSignature(line.modifiers, line.itemNotes);
        return line.menuItemId === item.id && lineSig === modifierSignature;
      });

      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }

      return [
        ...prev,
        {
          lineId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          menuItemId: item.id,
          name: item.name,
          category: item.category,
          subsection: item.subsection,
          basePrice: item.price,
          modifierExtra,
          unitPrice,
          quantity,
          modifiers,
          itemNotes: itemNotes || undefined,
        },
      ];
    });
  };

  const quickAddItem = (item: MenuItem) => {
    if (!item.available) return;
    if (item.hasModifiers && modifierGroups.length > 0) {
      const { modifiers, modifierExtra } = buildDefaultModifiers(
        modifierGroups,
        item.defaultTemp
      );
      addItemToTicket(item, 1, modifiers, modifierExtra, '');
    } else {
      addItemToTicket(item, 1);
    }
  };

  const handleCardClick = (item: MenuItem) => {
    quickAddItem(item);
  };

  const handleOpenCustomize = (e: React.MouseEvent, item: MenuItem) => {
    e.stopPropagation();
    if (!item.available) return;
    setCustomizingItem(item);
  };

  const handleQuickAddDefault = (e: React.MouseEvent, item: MenuItem) => {
    e.stopPropagation();
    quickAddItem(item);
  };

  const updateLineQuantity = (lineId: string, delta: number) => {
    setTicketItems((prev) =>
      prev
        .map((line) =>
          line.lineId === lineId
            ? { ...line, quantity: line.quantity + delta }
            : line
        )
        .filter((line) => line.quantity > 0)
    );
  };

  const removeLineItem = (lineId: string) => {
    setTicketItems((prev) => prev.filter((line) => line.lineId !== lineId));
  };

  // Trigger direct thermal print for a CompletedOrder (no preview modal)
  const triggerThermalPrint = (orderToPrint: CompletedOrder, customToast?: string) => {
    setPrintTargetOrder(orderToPrint);
    setPrintJobId((id) => id + 1);
    setToastMessage(
      customToast ?? `Order #${orderToPrint.orderNumber} sent to printer`
    );
  };

  // Complete Order & Print Receipt Directly (+ Auto-Sync to Google Sheets if connected)
  const handleCompleteAndPrint = async () => {
    if (ticketItems.length === 0 || isCashInsufficient) return;

    const newOrder: CompletedOrder = {
      id: `ord-${Date.now()}`,
      orderNumber: nextOrderNumber,
      createdAt: new Date().toISOString(),
      orderType,
      customerLabel: customerLabel.trim() || `Customer #${nextOrderNumber - 100}`,
      items: ticketItems,
      subtotal,
      tax,
      total,
      paymentMethod,
      amountTendered: numericCashTendered,
      changeDue,
      syncedToSheets: false,
    };

    const updatedOrders = [newOrder, ...orders];
    setOrders(updatedOrders);
    setActiveOrderIds((prev) => [...prev, newOrder.id]);
    setIsQueueExpanded(true);
    setNextOrderNumber((n) => n + 1);
    setTicketItems([]);
    setCashTenderedInput('');
    setCustomerLabel(`Customer #${nextOrderNumber - 99}`);

    const changeNote =
      paymentMethod === 'Cash' && changeDue > 0
        ? ` · Change: ${formatIQD(changeDue)}`
        : '';
    triggerThermalPrint(
      newOrder,
      `Order #${newOrder.orderNumber} sent to printer${changeNote}`
    );

    // Automatically sync this order (plus any earlier pending orders) to Google Sheets when connected
    const result = await flushOrdersToSheet({
      ordersSnapshot: updatedOrders,
      silent: true,
    });
    if (result.syncedCount > 0) {
      setToastMessage(
        result.syncedCount > 1
          ? `Order #${newOrder.orderNumber} printed · Synced ${result.syncedCount} orders to Sheets${changeNote}`
          : `Order #${newOrder.orderNumber} printed & synced to Sheets${changeNote}`
      );
    } else if (result.error) {
      console.error('Auto-sync error:', result.error);
      setToastMessage(
        `Order #${newOrder.orderNumber} printed (Sheets sync will retry)${changeNote}`
      );
    }
  };

  // Google Sign-In Handler
  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setSyncError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setNeedsAuth(false);
        const synced = await flushOrdersToSheet({ silent: true });
        setSyncSuccess(
          synced.syncedCount > 0
            ? `Connected to Google Workspace and auto-synced ${synced.syncedCount} pending order(s).`
            : 'Connected to Google Workspace. Orders will now sync automatically.'
        );
      }
    } catch (err: any) {
      setSyncError(err?.message || 'Google Sign-In was cancelled or failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setUser(null);
    setNeedsAuth(true);
    setSyncSuccess(null);
  };

  // Create New Google Sheet with Order Summary & Daily Income tabs (IQD)
  const handleCreateNewLedgerSheet = async () => {
    setSyncError(null);
    setSyncSuccess(null);
    setIsSyncing(true);
    try {
      let token = await getAccessToken();
      if (!token) {
        const loginRes = await googleSignIn();
        if (!loginRes) throw new Error('Please sign in with Google first.');
        setUser(loginRes.user);
        setNeedsAuth(false);
        token = loginRes.accessToken;
      }

      const created = await createCafeLedgerSpreadsheet(settings.cafeName);
      const nextSettings: CafeSettings = {
        ...settings,
        spreadsheetId: created.spreadsheetId,
        spreadsheetTitle: created.spreadsheetTitle,
        spreadsheetUrl: created.spreadsheetUrl,
      };
      setSettings(nextSettings);

      // Sync existing unsynced orders immediately in chronological order
      const unsynced = orders
        .filter((o) => !o.syncedToSheets)
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      await syncOrdersToGoogleSheet(created.spreadsheetId, unsynced, orders);
      setOrders((prev) => prev.map((o) => ({ ...o, syncedToSheets: true })));
      setSyncSuccess(
        `Created "${created.spreadsheetTitle}" and logged ${orders.length} order(s) in IQD!`
      );
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
        setSyncError('Please sign in with Google to create a spreadsheet.');
      } else {
        setSyncError(err?.message || 'Failed to create Google Sheet.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Connect Existing Google Sheet
  const handleConnectExistingSheet = async (sheetId: string) => {
    setSyncError(null);
    setSyncSuccess(null);
    setIsSyncing(true);
    try {
      let token = await getAccessToken();
      if (!token) {
        const loginRes = await googleSignIn();
        if (!loginRes) throw new Error('Please sign in with Google first.');
        setUser(loginRes.user);
        setNeedsAuth(false);
        token = loginRes.accessToken;
      }

      const verified = await ensureLedgerTabsOnSpreadsheet(sheetId);
      setSettings({
        ...settings,
        spreadsheetId: verified.spreadsheetId,
        spreadsheetTitle: verified.spreadsheetTitle,
        spreadsheetUrl: verified.spreadsheetUrl,
      });
      const synced = await flushOrdersToSheet({
        spreadsheetIdOverride: verified.spreadsheetId,
        ordersSnapshot: ordersRef.current,
        forceDailyRefresh: true,
        silent: true,
      });
      setSyncSuccess(
        synced.syncedCount > 0
          ? `Linked "${verified.spreadsheetTitle}" and auto-synced ${synced.syncedCount} pending order(s).`
          : `Linked "${verified.spreadsheetTitle}" with Order Summary & Daily Income tabs. Orders will sync automatically.`
      );
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
        setSyncError('Please sign in with Google first.');
      } else {
        setSyncError(err?.message || 'Could not link spreadsheet.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Sync Pending Orders to Sheet
  const handleSyncOrdersToSheet = async (ordersToSync: CompletedOrder[]) => {
    if (!settings.spreadsheetId) {
      setSyncError('Please create or link a Google Sheet first.');
      return;
    }
    setSyncError(null);
    setSyncSuccess(null);
    setIsSyncing(true);
    try {
      let token = await getAccessToken();
      if (!token) {
        const loginRes = await googleSignIn();
        if (!loginRes) throw new Error('Please sign in with Google first.');
        setUser(loginRes.user);
        setNeedsAuth(false);
        token = loginRes.accessToken;
      }

      const orderedBatch = [...ordersToSync].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      await syncOrdersToGoogleSheet(
        settings.spreadsheetId,
        orderedBatch,
        orders
      );
      const syncedIds = new Set(orderedBatch.map((o) => o.id));
      setOrders((prev) =>
        prev.map((o) =>
          syncedIds.has(o.id) ? { ...o, syncedToSheets: true } : o
        )
      );
      setSyncSuccess(
        `Synced ${orderedBatch.length} new order(s) to Google Sheets.`
      );
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
        setSyncError('Session expired. Please sign in with Google again.');
      } else {
        setSyncError(err?.message || 'Failed to sync orders to Google Sheet.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Test Receipt Handler
  const handlePrintTestReceipt = () => {
    const sampleOrder: CompletedOrder =
      orders[0] || {
        id: 'test-order',
        orderNumber: 100,
        createdAt: new Date().toISOString(),
        orderType: 'Dine-In',
        customerLabel: 'Test Order',
        items: [
          {
            lineId: 't1',
            menuItemId: 'm1',
            name: 'Coffee Sample',
            category: 'Espresso & Hot',
            basePrice: 4000,
            modifierExtra: 0,
            unitPrice: 4000,
            quantity: 1,
          },
        ],
        subtotal: 4000,
        tax: 0,
        total: 4000,
        paymentMethod: 'Cash',
        amountTendered: 5000,
        changeDue: 1000,
        syncedToSheets: false,
      };
    triggerThermalPrint(sampleOrder, `Test receipt (${settings.paperWidth}) sent to printer`);
  };

  const unsyncedCount = orders.filter((o) => !o.syncedToSheets).length;
  const todayRevenue = orders.reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="print-root min-h-screen flex flex-col bg-[#FAF8F5] text-zinc-900">
      {/* Dedicated @media print Thermal Receipt Container */}
      {printTargetOrder && (
        <div
          ref={printContainerRef}
          className={`hidden thermal-print-only ${
            settings.paperWidth === '58mm' ? 'thermal-58mm' : 'thermal-80mm'
          }`}
        >
          <ThermalReceiptContent
            order={printTargetOrder}
            settings={settings}
          />
        </div>
      )}

      {/* Top Navigation Bar — Strict 3-Zone Contract */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-8 px-6 py-3.5 bg-white border-b border-zinc-200">
        {/* Zone 1: Single text element Brand wordmark */}
        <a
          href="#register"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('register');
          }}
          className="text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
        >
          {settings.cafeName || 'Cafe Counter POS'}
        </a>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'register'
                ? 'border-amber-700 text-zinc-900 font-semibold'
                : 'border-transparent hover:text-zinc-900'
            }`}
          >
            Cashier Register
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('income')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'income'
                ? 'border-amber-700 text-zinc-900 font-semibold'
                : 'border-transparent hover:text-zinc-900'
            }`}
          >
            Income & Sheets ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'menu'
                ? 'border-amber-700 text-zinc-900 font-semibold'
                : 'border-transparent hover:text-zinc-900'
            }`}
          >
            Menu Items ({menuItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'setup'
                ? 'border-amber-700 text-zinc-900 font-semibold'
                : 'border-transparent hover:text-zinc-900'
            }`}
          >
            Printer Setup
          </button>
        </nav>

        {/* Zone 3: Orange Show/Hide Queue + Options Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsQueueExpanded((prev) => !prev)}
            className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
          >
            <ListOrdered className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isQueueExpanded ? 'Hide Queue' : 'Show Queue'}
              {activeQueueOrders.length > 0 ? ` (${activeQueueOrders.length})` : ''}
            </span>
            {isQueueExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsOptionsOpen(true)}
            className="px-3 py-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
            <span>Options</span>
          </button>
        </div>
      </header>

      {/* Retractable Game-Style Active Orders Queue Bar */}
      <ActiveOrdersRail
        activeOrders={activeQueueOrders}
        isExpanded={isQueueExpanded}
        onToggleExpanded={() => setIsQueueExpanded((prev) => !prev)}
        onCompleteTicket={handleFinishQueueTicket}
        onReprintOrder={(ord) => {
          triggerThermalPrint(ord, `Reprint for Order #${ord.orderNumber} sent to printer`);
        }}
      />

      {/* Main Content Area */}
      <main className="no-print flex-1">
        {activeTab === 'register' && (
          <div className="max-w-[1440px] mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 65% (8 columns): Cafe Menu Catalog (Clean Typographic Cards, No Pictures) */}
            <div className="lg:col-span-8 space-y-5">
              {/* Toolbar: Dynamic Section Filter + Subsection Filter + Search */}
              <div className="bg-white border border-zinc-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg overflow-x-auto">
                    {['All', ...categories].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat);
                          setSelectedSubsection('All');
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          selectedCategory === cat
                            ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                    <div className="relative flex-1 sm:w-48">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search menu items..."
                        className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
                      />
                    </div>
                    <div className="relative flex items-center shrink-0">
                      <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
                      <select
                        aria-label="Sort menu items"
                        value={menuSortMode}
                        onChange={(e) =>
                          setMenuSortMode(e.target.value as MenuSortMode)
                        }
                        className="pl-7 pr-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 focus:border-amber-700 focus:outline-none"
                      >
                        {MENU_SORT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {availableSubsections.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-zinc-100">
                    <span className="text-[11px] font-medium text-zinc-400 mr-1">
                      Subsection:
                    </span>
                    {['All', ...availableSubsections].map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setSelectedSubsection(sub)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap ${
                          selectedSubsection === sub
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

              {/* Empty Menu State vs. Item Cards Grid */}
              {menuItems.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mx-auto">
                    <UtensilsCrossed className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-zinc-900">
                      Your Cafe Register is Ready
                    </h3>
                    <p className="text-xs text-zinc-500 max-w-md mx-auto mt-1 leading-relaxed">
                      Create your own menu sections and subsections, then add your items with custom IQD prices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('menu')}
                    className="px-5 py-2.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold transition-colors inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Your First Menu Item</span>
                  </button>
                </div>
              ) : visibleMenuItems.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center space-y-3">
                  <p className="text-sm text-zinc-600">
                    {searchQuery.trim()
                      ? `No items match "${searchQuery}".`
                      : 'No items in this section yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      setSelectedSubsection('All');
                    }}
                    className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold"
                  >
                    Show All Items
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {visibleMenuItems.map((item) => {
                    const inTicketQty = ticketItems
                      .filter((t) => t.menuItemId === item.id)
                      .reduce((sum, t) => sum + t.quantity, 0);

                    return (
                      <div
                        key={item.id}
                        onClick={() => handleCardClick(item)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardClick(item);
                          }
                        }}
                        className={`group bg-white border rounded-xl p-4 transition-all flex flex-col justify-between text-left select-none min-h-[140px] ${
                          !item.available
                            ? 'border-zinc-200 opacity-55 cursor-not-allowed'
                            : inTicketQty > 0
                            ? 'border-amber-700 bg-amber-50/20 shadow-xs cursor-pointer hover:border-amber-800'
                            : 'border-zinc-200 cursor-pointer hover:border-zinc-300 hover:shadow-xs'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-zinc-500">
                              {item.category}
                              {item.subsection ? ` › ${item.subsection}` : ''}
                              {!item.available && ' · Sold Out'}
                            </span>
                            {inTicketQty > 0 && (
                              <span className="bg-amber-700 text-white font-mono text-xs font-bold px-2 py-0.5 rounded tabular-nums">
                                {inTicketQty} in order
                              </span>
                            )}
                          </div>

                          <div className="flex items-baseline justify-between gap-2 mt-2">
                            <h3 className="text-base font-bold text-zinc-900 leading-snug">
                              {item.name}
                            </h3>
                            <span className="font-mono font-bold text-sm text-zinc-900 tabular-nums shrink-0">
                              {formatIQD(item.price)}
                            </span>
                          </div>

                          {item.description && (
                            <p className="text-xs text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </div>

                        {/* Card Footer Actions */}
                        <div className="pt-3 mt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                          {item.hasModifiers ? (
                            <button
                              type="button"
                              disabled={!item.available}
                              onClick={(e) => handleOpenCustomize(e, item)}
                              className="px-2 py-1 -ml-2 rounded-lg text-xs text-amber-800 font-semibold flex items-center gap-1 hover:bg-amber-50 disabled:opacity-50 disabled:hover:bg-transparent transition-colors whitespace-nowrap"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>Customize</span>
                            </button>
                          ) : (
                            <span className="text-xs text-zinc-400">
                              Direct ring-in
                            </span>
                          )}

                          <button
                            type="button"
                            disabled={!item.available}
                            onClick={(e) => handleQuickAddDefault(e, item)}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] hover:bg-amber-700 hover:text-white text-zinc-800 border border-zinc-200 hover:border-amber-700 text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Quick Add</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right 35% (4 columns): Contiguous Active Order Ticket & Checkout Register */}
            <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col">
              {/* Ticket Header */}
              <div className="p-4 bg-[#FAF8F5] border-b border-zinc-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-mono text-zinc-500 tabular-nums">
                      TICKET #{nextOrderNumber} · TODAY: {formatIQD(todayRevenue)}
                    </span>
                    <input
                      type="text"
                      value={customerLabel}
                      onChange={(e) => setCustomerLabel(e.target.value)}
                      aria-label="Customer name or table label"
                      className="block w-full text-base font-bold text-zinc-900 bg-transparent border-b border-transparent hover:border-zinc-300 focus:border-amber-700 focus:outline-none mt-0.5"
                    />
                  </div>

                  {/* Dine-In / Takeaway Toggle */}
                  <div className="flex items-center gap-1 p-1 bg-zinc-200/80 rounded-lg shrink-0">
                    {(['Dine-In', 'Takeaway'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setOrderType(type)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          orderType === type
                            ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ticket Line Items */}
              <div className="divide-y divide-zinc-200 max-h-[310px] overflow-y-auto">
                {ticketItems.length === 0 ? (
                  <div className="py-12 px-6 text-center space-y-2">
                    <p className="text-sm font-semibold text-zinc-700">
                      No items in current order
                    </p>
                    <p className="text-xs text-zinc-500">
                      Tap any item on the left to ring it in.
                    </p>
                  </div>
                ) : (
                  ticketItems.map((line) => {
                    const lineTotal = line.unitPrice * line.quantity;
                    return (
                      <div key={line.lineId} className="p-3.5 hover:bg-zinc-50/60">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm text-zinc-900">
                              {line.name}
                            </div>
                            {line.modifiers && (() => {
                              const labels = getModifierLabels(line.modifiers);
                              if (labels.length === 0 && !line.modifiers.notes) {
                                return null;
                              }
                              return (
                                <div className="text-xs text-zinc-500 mt-0.5 leading-snug">
                                  {labels.length > 0 && <span>{labels.join(' · ')}</span>}
                                  {line.modifiers.notes && (
                                    <span className="block text-amber-800 font-medium">
                                      Note: &ldquo;{line.modifiers.notes}&rdquo;
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                            {!line.modifiers && line.itemNotes && (
                              <div className="text-xs text-amber-800 mt-0.5">
                                Note: &ldquo;{line.itemNotes}&rdquo;
                              </div>
                            )}
                          </div>

                          <div className="font-mono font-bold text-sm text-zinc-900 tabular-nums shrink-0">
                            {formatIQD(lineTotal)}
                          </div>
                        </div>

                        {/* Stepper Controls */}
                        <div className="flex items-center justify-between mt-2.5">
                          <span className="text-xs font-mono text-zinc-400 tabular-nums">
                            {formatIQD(line.unitPrice)} each
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateLineQuantity(line.lineId, -1)}
                              className="w-7 h-7 rounded-md border border-zinc-300 flex items-center justify-center text-zinc-700 hover:bg-zinc-100"
                              aria-label="Decrease item quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateLineQuantity(line.lineId, 1)}
                              className="w-7 h-7 rounded-md border border-zinc-300 flex items-center justify-center text-zinc-700 hover:bg-zinc-100"
                              aria-label="Increase item quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeLineItem(line.lineId)}
                              className="w-7 h-7 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center ml-1"
                              aria-label="Remove line item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Payment & Cash Change Calculator Module (IQD) */}
              <div className="p-4 bg-[#FAF8F5] border-t border-zinc-200 space-y-4">
                {/* Subtotal / Tax / Total in IQD */}
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatIQD(subtotal)}
                    </span>
                  </div>
                  {settings.taxRatePercent > 0 && (
                    <div className="flex justify-between text-zinc-600">
                      <span>Tax ({settings.taxRatePercent}%)</span>
                      <span className="font-mono tabular-nums">{formatIQD(tax)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold text-zinc-900 pt-1.5 border-t border-zinc-200">
                    <span>Total Due</span>
                    <span className="font-mono tabular-nums text-lg">
                      {formatIQD(total)}
                    </span>
                  </div>
                </div>

                {/* Payment Method Switch: Cash vs Card */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash')}
                    className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                      paymentMethod === 'Cash'
                        ? 'border-amber-700 bg-amber-50/90 text-zinc-900'
                        : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    <span>Cash Payment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Card')}
                    className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                      paymentMethod === 'Card'
                        ? 'border-amber-700 bg-amber-50/90 text-zinc-900'
                        : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Card / POS</span>
                  </button>
                </div>

                {/* Clean Manual Cash Tendered & Change Calculator (No preset dollar pills) */}
                {paymentMethod === 'Cash' && ticketItems.length > 0 && (
                  <div className="bg-white border border-zinc-200 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-700">
                        Cash Tendered (IQD)
                      </span>
                      <button
                        type="button"
                        onClick={() => setCashTenderedInput(String(total))}
                        className="text-[11px] font-medium text-amber-800 hover:underline"
                      >
                        Exact Amount
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 items-center">
                      <div>
                        <input
                          type="number"
                          step="250"
                          min="0"
                          value={cashTenderedInput}
                          onChange={(e) => setCashTenderedInput(e.target.value)}
                          placeholder={String(total)}
                          className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-sm font-mono font-bold tabular-nums text-zinc-900 focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div className="text-right">
                        <span className="block text-[10px] text-zinc-500">
                          Change Due
                        </span>
                        <span
                          className={`font-mono font-bold text-sm tabular-nums ${
                            isCashInsufficient
                              ? 'text-red-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {isCashInsufficient
                            ? 'Insufficient'
                            : formatIQD(changeDue)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Primary Checkout & Print Button */}
                <div className="flex items-center gap-2">
                  {ticketItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTicketItems([])}
                      className="px-3 py-3 rounded-lg border border-zinc-300 bg-white text-xs font-semibold text-zinc-600 hover:text-red-600 hover:border-red-200 transition-colors"
                    >
                      Clear
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={ticketItems.length === 0 || isCashInsufficient}
                    onClick={handleCompleteAndPrint}
                    className="flex-1 py-3 px-4 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:bg-zinc-300 disabled:text-zinc-500 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shadow-xs"
                  >
                    <Printer className="w-4 h-4" />
                    <span>
                      Complete & Print ({settings.paperWidth})
                    </span>
                  </button>
                </div>

                {/* Subtle Sheet Sync Footnote */}
                <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-0.5">
                  <span className="flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>
                      {settings.spreadsheetId
                        ? 'Auto-logging to Google Sheets'
                        : 'Local register log active'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('income')}
                    className="text-zinc-700 hover:text-zinc-900 underline"
                  >
                    {settings.spreadsheetId ? 'View Sheet' : 'Link Sheet'}
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'income' && (
          <IncomeAndSheetsView
            orders={orders}
            settings={settings}
            user={user}
            needsAuth={needsAuth}
            isSigningIn={isSigningIn}
            isSyncing={isSyncing}
            syncError={syncError}
            syncSuccess={syncSuccess}
            onGoogleLogin={handleGoogleLogin}
            onGoogleLogout={handleGoogleLogout}
            onCreateNewLedgerSheet={handleCreateNewLedgerSheet}
            onConnectExistingSheet={handleConnectExistingSheet}
            onSyncOrdersToSheet={handleSyncOrdersToSheet}
            onReprintOrder={(ord) => {
              triggerThermalPrint(ord, `Reprint for Order #${ord.orderNumber} sent to printer`);
            }}
            onDeleteOrder={handleDeleteOrder}
            onClearAllOrders={() => {
              setOrders([]);
              setActiveOrderIds([]);
              setIsQueueExpanded(false);
              void flushOrdersToSheet({
                ordersSnapshot: [],
                forceDailyRefresh: true,
                silent: true,
              });
            }}
          />
        )}

        {activeTab === 'menu' && (
          <MenuManagerView
            menuItems={menuItems}
            categories={categories}
            modifierGroups={modifierGroups}
            orders={orders}
            settings={settings}
            nextOrderNumber={nextOrderNumber}
            menuSortMode={menuSortMode}
            onChangeMenuSortMode={setMenuSortMode}
            onMoveMenuItem={handleMoveMenuItem}
            onChangeModifierGroups={setModifierGroups}
            onAddCategory={handleAddCategory}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
            onAddMenuItem={(item) => setMenuItems((prev) => [item, ...prev])}
            onUpdateMenuItem={(updated) =>
              setMenuItems((prev) =>
                prev.map((m) => (m.id === updated.id ? updated : m))
              )
            }
            onDeleteMenuItem={(id) =>
              setMenuItems((prev) => prev.filter((m) => m.id !== id))
            }
            onRestoreBackup={handleRestoreBackup}
            onBackToRegister={() => setActiveTab('register')}
          />
        )}

        {activeTab === 'setup' && (
          <PrinterAndStoreSetupView
            settings={settings}
            menuItems={menuItems}
            categories={categories}
            modifierGroups={modifierGroups}
            orders={orders}
            nextOrderNumber={nextOrderNumber}
            onUpdateSettings={setSettings}
            onRestoreBackup={handleRestoreBackup}
            onPrintTestReceipt={handlePrintTestReceipt}
          />
        )}
      </main>

      {/* Drink & Item Customization Modal */}
      {customizingItem && (
        <ModifierModal
          item={customizingItem}
          modifierGroups={modifierGroups}
          onClose={() => setCustomizingItem(null)}
          onConfirmAdd={addItemToTicket}
        />
      )}

      {/* Options Modal: Google Sheets Connection + Install App */}
      {isOptionsOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setIsOptionsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-zinc-900">Options</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Connect Google Sheets or install this register on your device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOptionsOpen(false)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100"
                aria-label="Close options"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Google Sheets Option */}
              <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Google Sheets Sync</span>
                  </div>
                  <span className="text-[11px] font-medium text-zinc-500">
                    {settings.spreadsheetId
                      ? unsyncedCount > 0
                        ? `${unsyncedCount} pending`
                        : 'Connected'
                      : 'Not linked'}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  {settings.spreadsheetId
                    ? `Linked to "${settings.spreadsheetTitle || 'Cafe Ledger'}". Open Income & Sheets to sync or manage your spreadsheet.`
                    : 'Link a Google Sheet to automatically record orders and daily IQD income.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsOptionsOpen(false);
                    setActiveTab('income');
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>
                    {settings.spreadsheetId
                      ? unsyncedCount > 0
                        ? `Sync ${unsyncedCount} to Sheets`
                        : 'Open Connected Sheet'
                      : 'Connect Google Sheets'}
                  </span>
                </button>
              </div>

              {/* Install App Option */}
              <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-4 space-y-2.5">
                <div className="text-xs font-bold text-zinc-900">
                  Install Standalone App
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Add this register to your desktop, tablet, or phone so it runs in its own window and works offline.
                </p>
                <PWAInstallButton variant="card" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOptionsOpen(false)}
              className="w-full py-2 px-4 rounded-lg border border-zinc-300 bg-white text-zinc-700 text-xs font-medium hover:bg-zinc-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Direct Print & Sync Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          <Printer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Offline Status Banner */}
      <OfflineIndicator />
    </div>
  );
}
