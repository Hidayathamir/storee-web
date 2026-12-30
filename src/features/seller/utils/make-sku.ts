import { slugify } from '@/utils/slugify';

// The reason the SKU has a random end is because it must be unique in the whole store.
export const makeSku = (name: string, end: string) =>
  `${slugify(name).slice(0, 20) || 'item'}-${end}`.toUpperCase();
