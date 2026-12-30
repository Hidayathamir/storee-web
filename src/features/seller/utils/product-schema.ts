import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().min(1, 'Required').max(255),
  category_id: z.coerce.number<number | string>().min(1, 'Required'),
  description: z.string().max(5000).optional(),
  status: z.enum(['draft', 'active']),
  weight_grams: z.coerce.number<number | string>().int().min(1).max(100000),
});

const MAX_PHOTOS = 5;
const MAX_BYTES = 10 * 1024 * 1024;

export const newProductSchema = productSchema.extend({
  price: z.coerce.number<number | string>().int().min(1, 'Required'),
  stock: z.coerce.number<number | string>().int().min(1, 'At least 1'),
  photos: z
    .custom<FileList>()
    .optional()
    .refine((files) => (files?.length ?? 0) <= MAX_PHOTOS, 'At most 5 photos')
    .refine(
      (files) =>
        [...(files ?? [])].every(
          (file) => file.type.startsWith('image/') && file.size <= MAX_BYTES,
        ),
      'Choose photos of at most 10 MB each',
    ),
});
