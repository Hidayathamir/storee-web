import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CreateProductRequest } from '@/types/api';
import { randomId } from '@/utils/random-id';
import { slugify } from '@/utils/slugify';

import {
  createProduct,
  createVariant,
  updateProduct,
  uploadProductImage,
} from './products';

export type Listing = Omit<CreateProductRequest, 'slug' | 'images'> & {
  price: number;
  stock: number;
  photos: File[];
};

const createListing = async ({ price, stock, photos, ...details }: Listing) => {
  const end = randomId().slice(0, 8);
  // The reason the address gets a random end is because two shops can sell a product with the same name, but an address must be unique.
  const slug = `${slugify(details.name).slice(0, 200) || 'product'}-${end}`;
  const sku = `${slugify(details.name).slice(0, 20) || 'item'}-${end}`;
  // The reason the product starts as a draft is because buyers must not see it before it has a price.
  const product = await createProduct({
    ...details,
    slug,
    images: [],
    status: 'draft',
  });
  try {
    await createVariant({
      productId: product.id,
      body: { sku: sku.toUpperCase(), price, stock, options: [] },
    });
    let images: string[] = [];
    for (const file of photos)
      images =
        (await uploadProductImage({ productId: product.id, file })).images ??
        images;
    if (details.status === 'active')
      await updateProduct({
        id: product.id,
        body: { ...details, slug, images, status: 'active' },
      });
    return { isComplete: true };
  } catch {
    // The reason this is no error is because the draft exists, and a second try would make a second product.
    return { isComplete: false };
  }
};

export const useCreateListing = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createListing,
    onSuccess: () =>
      Promise.all(
        // The reason the user is loaded again is because the first product turns a buyer into a seller.
        [['products'], ['products-search'], ['authenticated-user']].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
};
