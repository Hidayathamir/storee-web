import { default as dayjs } from 'dayjs';

export const formatDate = (date: number | string) =>
  dayjs(date).format('D MMM YYYY, HH:mm');

export const formatDay = (date: number | string) =>
  dayjs(date).format('D MMM YYYY');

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

// The reason the number rounds down is because "1.3K sold" for 1,299 units would promise too much.
export const formatSold = (count: number): string =>
  `${new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1, roundingMode: 'floor' } as Intl.NumberFormatOptions).format(count)} sold`;
