import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';

import { authHandlers } from './auth';
import {
  addressHandlers,
  cartHandlers,
  notificationHandlers,
  orderHandlers,
  wishlistHandlers,
} from './cart-orders';
import { productHandlers } from './products';
import { promoHandlers } from './promo';
import { sellerHandlers } from './seller';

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
