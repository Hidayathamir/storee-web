import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';

import { seedStore } from '../db';

import { authHandlers } from './auth';
import {
  addressHandlers,
  cartHandlers,
  notificationHandlers,
  orderHandlers,
  resetCartOrders,
  wishlistHandlers,
} from './cart-orders';
import { productHandlers, resetProducts } from './products';
import { promoHandlers, resetPromo } from './promo';
import { resetSellerCategories, sellerHandlers } from './seller';

export const handlers = [
  ...authHandlers,
  ...productHandlers,
  ...cartHandlers,
  ...addressHandlers,
  ...orderHandlers,
  ...notificationHandlers,
  ...wishlistHandlers,
  ...sellerHandlers,
  ...promoHandlers,
  http.get(`${env.API_URL}/healthcheck`, async () => {
    return HttpResponse.json({ ok: true });
  }),
];

export const resetMockState = () => {
  resetSellerCategories();
  resetPromo();
  resetCartOrders();
  resetProducts();
  seedStore();
};
