import { default as dayjs } from 'dayjs';

export const formatDate = (date: number | string) =>
  dayjs(date).format('MMMM D, YYYY h:mm A');

export const formatPrice = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
};

// The reason short labels exist is because facet bands need compact text on mobile without losing the exact IDR values.
export const formatPriceShort = (value: number): string =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value);
