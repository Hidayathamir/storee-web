import { ImagePlus, X } from 'lucide-react';
import { ChangeEvent, useState } from 'react';

import { Spinner } from '@/components/ui/spinner';
import type { Product } from '@/types/api';
import { confirmDelete } from '@/utils/confirm-delete';

import { useDeleteProductImage, useUploadProductImage } from '../api/products';

const MAX_BYTES = 10 * 1024 * 1024;

export const ProductPhotos = ({ product }: { product: Product }) => {
  const uploadImage = useUploadProductImage();
  const deleteImage = useDeleteProductImage();
  const [error, setError] = useState('');

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    // The reason size and type are checked here is because the backend rejects non-images and oversized files, and the mutation error toast alone does not explain which file failed.
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be 10MB or smaller.');
      return;
    }
    setError('');
    uploadImage.mutate(
      { productId: product.id, file },
      { onError: (err) => setError(err.message || 'Upload failed.') },
    );
  };

  return (
    <div>
      <p className="text-sm font-medium">Photos</p>
      <ul className="mt-2 flex flex-wrap gap-3">
        {product.images?.map((src) => (
          <li key={src} className="relative">
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-24 rounded-md border object-cover"
            />
            <button
              type="button"
              aria-label={`Remove image for ${product.name}`}
              disabled={deleteImage.isPending}
              onClick={confirmDelete(() =>
                deleteImage.mutate({ productId: product.id, imageUrl: src }),
              )}
              className="absolute right-0 top-0 flex size-11 items-start justify-end p-1"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-card text-destructive shadow">
                <X className="size-4" aria-hidden="true" />
              </span>
            </button>
          </li>
        ))}
        <li>
          <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-primary/40 text-sm font-medium text-primary focus-within:ring-2 focus-within:ring-ring hover:border-primary hover:bg-accent">
            {uploadImage.isPending ? (
              <Spinner size="sm" />
            ) : (
              <ImagePlus className="size-6" aria-hidden="true" />
            )}
            {uploadImage.isPending ? 'Uploading…' : 'Add photo'}
            <input
              type="file"
              accept="image/*"
              aria-label={`Upload image for ${product.name}`}
              className="sr-only"
              disabled={uploadImage.isPending}
              onChange={upload}
            />
          </label>
        </li>
      </ul>
      {error && (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
