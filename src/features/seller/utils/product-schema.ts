import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().min(1, 'Required').max(255),
  category_id: z.coerce.number<number | string>(),
  description: z.string().max(5000).optional(),
  status: z.enum(['draft', 'active']),
  weight_grams: z.coerce.number<number | string>().int().min(1).max(100000),
});
