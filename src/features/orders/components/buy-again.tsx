import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { apiPost } from '@/lib/api-client';
import { Order } from '@/types/api';

export const BuyAgain = ({ order }: { order: Order }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAdding, setAdding] = useState(false);

  const handleClick = async () => {
    setAdding(true);
    let added = 0;
    for (const item of order.items) {
      try {
        await apiPost('/api/cart/items', {
          variant_id: item.variant_id,
          quantity: item.quantity,
        });
        added += 1;
      } catch {
        // The reason one failed product does not stop the others is because it can be sold out, and api-client already shows the error.
      }
    }
    await queryClient.invalidateQueries({ queryKey: ['cart'] });
    setAdding(false);
    if (added > 0) navigate(paths.app.cart.getHref());
  };

  return (
    <Button variant="buy" size="sm" isLoading={isAdding} onClick={handleClick}>
      Buy again
    </Button>
  );
};
