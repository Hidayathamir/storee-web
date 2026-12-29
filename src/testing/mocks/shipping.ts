import { ShippingChoice, ShippingQuote } from '@/types/api';

import { db } from './db';

// The reason this repeats the zones and prices of the backend is because mock totals must match the live ones.
const ZONES = [
  'jakarta dki jkt jawa java jabar jateng jatim banten yogyakarta yogya jogjakarta jogja diy',
  'bali nusa ntb ntt',
  'aceh nad sumatera sumatra sumut sumbar sumsel riau kepri jambi bengkulu lampung bangka belitung babel',
  'kalimantan borneo kalbar kalteng kalsel kaltim kaltara',
  'sulawesi gorontalo sulut sulteng sulsel sultra sulbar',
].map((words) => words.split(' '));
const RATES = [
  {
    code: 'jne_reg',
    courier: 'JNE',
    service: 'REG',
    perKg: [12000, 22000, 25000, 35000, 38000, 85000],
  },
  {
    code: 'jnt_ez',
    courier: 'J&T',
    service: 'EZ',
    perKg: [13000, 23000, 26000, 36000, 40000, 90000],
  },
  {
    code: 'sicepat_halu',
    courier: 'SiCepat',
    service: 'HALU',
    perKg: [9000, 18000, 20000, 30000, 33000, 75000],
  },
];

// The reason this can return null is because an unknown courier has no price.
export const quoteShipping = (
  items: { product_id: number; quantity: number }[],
  province: string,
  choices: ShippingChoice[] = [],
): ShippingQuote[] | null => {
  const words = province.toLowerCase().split(/[^a-z]+/);
  const zones = words
    .map((word) => ZONES.findIndex((names) => names.includes(word)))
    .filter((index) => index >= 0);
  const zone = zones[0] ?? 5;
  const quotes: ShippingQuote[] = [];
  for (const item of items) {
    const product = db.products.get(item.product_id);
    const sellerId = product?.seller_id ?? 0;
    let quote = quotes.find((q) => q.seller_id === sellerId);
    if (!quote) {
      quote = {
        seller_id: sellerId,
        seller_name: product?.seller?.name ?? '',
        weight_grams: 0,
        code: '',
        cost: 0,
        options: [],
      };
      quotes.push(quote);
    }
    quote.weight_grams += (product?.weight_grams ?? 1000) * item.quantity;
  }
  for (const quote of quotes) {
    const kilograms = Math.max(1, Math.ceil(quote.weight_grams / 1000));
    quote.options = RATES.map(({ perKg, ...rate }) => ({
      ...rate,
      cost: perKg[zone] * kilograms,
    }));
    const code = choices.find((c) => c.seller_id === quote.seller_id)?.code;
    const chosen = code
      ? quote.options.find((o) => o.code === code)
      : quote.options[0];
    if (!chosen) return null;
    quote.code = chosen.code;
    quote.cost = chosen.cost;
  }
  return quotes;
};
