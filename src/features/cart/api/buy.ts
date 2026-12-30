import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';

import { addCartItem, getCart, updateCartItem } from './cart';

type Choice = { variant_id: number; quantity: number; buy_now: boolean };

const putInCart = async ({ variant_id, quantity, buy_now }: Choice) => {
  if (!buy_now) {
    await addCartItem({ variant_id, quantity });
    return undefined;
  }
  const { items } = await getCart();
  const inCart = items.find((item) => item.variant_id === variant_id);
  // The reason "Buy now" sets the quantity is because the buyer pays for the number on the page, not for that number plus the one already in the cart.
  if (inCart) await updateCartItem({ id: inCart.id, quantity });
  else await addCartItem({ variant_id, quantity });
  return getCart();
};

export const useBuy = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const notify = useNotifications((s) => s.addNotification);
  return useMutation({
    mutationFn: putInCart,
    onSuccess: (cart, { variant_id }) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      const openCart = () => navigate(paths.app.cart.getHref());
      if (!cart) {
        notify({
          type: 'success',
          title: 'Added to cart',
          action: { text: 'View cart', onClick: openCart },
        });
        return;
      }
      const bought = cart.items.find((item) => item.variant_id === variant_id);
      if (bought) navigate(paths.app.checkout.getHref([bought.id]));
      else openCart();
    },
  });
};
