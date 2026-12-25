import { MenuItem, MenuSortMode } from '../types';

export const MENU_SORT_OPTIONS: { value: MenuSortMode; label: string }[] = [
  { value: 'default', label: 'Default / Custom (#)' },
  { value: 'original', label: 'Original Saved Order' },
  { value: 'price-asc', label: 'Price: Low → High' },
  { value: 'price-desc', label: 'Price: High → Low' },
  { value: 'name-asc', label: 'Name: A → Z' },
  { value: 'name-desc', label: 'Name: Z → A' },
];

export function sortMenuItems(items: MenuItem[], mode: MenuSortMode): MenuItem[] {
  if (mode === 'original') {
    return items;
  }

  const withIndex = items.map((item, index) => ({ item, index }));

  withIndex.sort((a, b) => {
    switch (mode) {
      case 'default': {
        const hasA = typeof a.item.sortOrder === 'number' && !isNaN(a.item.sortOrder);
        const hasB = typeof b.item.sortOrder === 'number' && !isNaN(b.item.sortOrder);
        if (hasA && hasB) {
          if (a.item.sortOrder! !== b.item.sortOrder!) {
            return a.item.sortOrder! - b.item.sortOrder!;
          }
          return a.index - b.index;
        }
        if (hasA) return -1;
        if (hasB) return 1;
        return a.index - b.index;
      }
      case 'price-asc': {
        if (a.item.price !== b.item.price) return a.item.price - b.item.price;
        return a.item.name.localeCompare(b.item.name);
      }
      case 'price-desc': {
        if (a.item.price !== b.item.price) return b.item.price - a.item.price;
        return a.item.name.localeCompare(b.item.name);
      }
      case 'name-asc': {
        const cmp = a.item.name.localeCompare(b.item.name, undefined, {
          sensitivity: 'base',
        });
        return cmp !== 0 ? cmp : a.index - b.index;
      }
      case 'name-desc': {
        const cmp = b.item.name.localeCompare(a.item.name, undefined, {
          sensitivity: 'base',
        });
        return cmp !== 0 ? cmp : a.index - b.index;
      }
      default:
        return a.index - b.index;
    }
  });

  return withIndex.map((entry) => entry.item);
}
