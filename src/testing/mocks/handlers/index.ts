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

export const handlers = [
  ...authHandlers,
  ...productHandlers,
  ...cartHandlers,
  ...addressHandlers,
  ...orderHandlers,
  ...notificationHandlers,
  ...wishlistHandlers,
  http.get(`${env.API_URL}/healthcheck`, async () => {
    return HttpResponse.json({ ok: true });
  }),
];
