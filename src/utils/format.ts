import { default as dayjs } from 'dayjs';

export const formatDate = (date: number | string) =>
  dayjs(date).format('MMMM D, YYYY h:mm A');

/** Backend money is integer minor units in Rp style (e.g. 150000). */
export const formatPrice = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
};
