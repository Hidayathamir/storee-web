import { z } from 'zod';

// The reason the part after a comma is dropped is because the rupiah has no cents here, and "25.500,00" must not become 2550000.
const digitsOf = (text: string) =>
  text
    .split(',')[0]
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 15);

export const groupDigits = (text: string) =>
  digitsOf(text).replace(/\B(?=(\d{3})+$)/g, '.');

export const parseMoney = (value: string | number | null | undefined) =>
  typeof value === 'number' ? value : Number(digitsOf(value ?? ''));

// The reason every money field must use this schema is because Number("25.500") is 25.5.
export const money = (least = 1, message = 'Use Rp 1 or more') =>
  z
    .union([z.string(), z.number()])
    .transform(parseMoney)
    .pipe(z.number().int().min(least, message));

export const optionalMoney = () => money(0).optional();
