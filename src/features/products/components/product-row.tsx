import { useId } from 'react';

import { Product } from '@/types/api';

import { ProductCard } from './product-card';

type ProductRowProps = {
  title: string;
  query: { data?: { items: Product[] }; isLoading: boolean };
};

export const ProductRow = ({ title, query }: ProductRowProps) => {
  const headingId = useId();
  const items = query.data?.items ?? [];
  // The reason a failed or empty row shows nothing is because it is an extra, and the page works without it.
  if (!query.isLoading && items.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="mb-8">
      <h2 id={headingId} className="mb-3 text-lg font-semibold">
        {title}
      </h2>
      <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
        {query.isLoading
          ? Array.from({ length: 6 }, (_, i) => (
              <li
                key={i}
                aria-hidden="true"
                className="h-72 w-40 shrink-0 animate-pulse rounded-lg bg-muted sm:w-48"
              />
            ))
          : items.map((product) => (
              <li key={product.id} className="w-40 shrink-0 snap-start sm:w-48">
                <ProductCard product={product} />
              </li>
            ))}
      </ul>
    </section>
  );
};
