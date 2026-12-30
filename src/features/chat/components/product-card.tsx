import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { ChatProduct } from '@/types/api';
import { formatPrice } from '@/utils/format';

export const ProductCard = ({ product }: { product: ChatProduct }) => (
  <Link
    to={paths.product.getHref(product.id)}
    className="flex min-w-0 max-w-xs items-center gap-3 rounded border bg-card p-2 text-sm text-foreground hover:shadow-sm"
  >
    {product.image_url ? (
      <img
        src={product.image_url}
        alt=""
        className="size-12 shrink-0 rounded object-cover"
      />
    ) : (
      <span
        aria-hidden="true"
        className="size-12 shrink-0 rounded bg-muted"
      ></span>
    )}
    <span className="min-w-0">
      <span className="block truncate font-medium">{product.name}</span>
      {product.price !== null && (
        <span className="block font-semibold text-buy">
          {formatPrice(product.price)}
        </span>
      )}
    </span>
  </Link>
);
