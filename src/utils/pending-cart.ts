const KEY = 'storee_pending_cart';

export type PendingCart = {
  product_id: number;
  variant_id: number;
  quantity: number;
  buy_now: boolean;
};

// The reason the choice waits in this tab is because a guest must log in first, and would otherwise lose it.
export const savePendingCart = (choice: PendingCart) =>
  sessionStorage.setItem(KEY, JSON.stringify(choice));

export const takePendingCart = (productId: number): PendingCart | null => {
  const raw = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (!raw) return null;
  const choice = JSON.parse(raw) as PendingCart;
  return choice.product_id === productId ? choice : null;
};

// The reason the address also has a mark is because an old choice must not go into the cart when the user only visits the product again.
export const RESUME_PARAM = 'resume';
