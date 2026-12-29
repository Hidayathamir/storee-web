import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';

import { seedStore } from '../db';

import { authHandlers } from './auth';
import { bundleDealHandlers } from './bundle-deals';
import {
  addressHandlers,
  cartHandlers,
  notificationHandlers,
  orderHandlers,
  resetCartOrders,
  wishlistHandlers,
} from './cart-orders';
import { chatHandlers } from './chat';
import { productReportHandlers } from './product-reports';
import { productHandlers, resetProducts } from './products';
import { promoHandlers, resetPromo } from './promo';
import { resetSellerCategories, sellerHandlers } from './seller';

export const handlers = [
  ...authHandlers,
  ...bundleDealHandlers,
  ...productReportHandlers,
  ...productHandlers,
  ...cartHandlers,
  ...addressHandlers,
  ...orderHandlers,
  ...notificationHandlers,
  ...chatHandlers,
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
