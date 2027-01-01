import { expect, test, type Page } from '@playwright/test';

import {
  adminToken,
  api,
  enterApp,
  makeAddress,
  makeCategory,
  makeProduct,
  makeSuffix,
  makeUser,
  makeVoucher,
  payOrder,
  placeOrder,
} from './helpers';

const WIDTH = 390;
test.use({ viewport: { width: WIDTH, height: 844 } });

// The reason this measures each element is because a parent that hides its overflow cuts the text off, and then the page itself does not scroll.
const tooWide = (page: Page) =>
  page.evaluate((width) => {
    const isAllowed = (element: Element) => {
      for (let p = element.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p);
        if (/auto|scroll/.test(style.overflowX) && !p.querySelector('main'))
          return true;
      }
      return false;
    };
    return [
      ...document.querySelectorAll('h1,h2,h3,p,a,button,input,select,li,img'),
    ]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return (
          box.width > 1 &&
          (box.right > width + 1 || box.left < -1) &&
          !isAllowed(element)
        );
      })
      .map(
        (element) =>
          `${element.tagName} ${(element.textContent ?? '').slice(0, 40)}`,
      )
      .slice(0, 5);
  }, WIDTH);

const checkPages = async (page: Page, paths: string[]) => {
  for (const path of paths) {
    await page.evaluate((p) => window.location.assign(p), path);
    await page.waitForURL((url) => url.pathname + url.search === path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main').first()).toBeVisible();
    expect(await tooWide(page), `${path} fits on a phone`).toEqual([]);
  }
};

const inHours = (hours: number) =>
  new Date(Date.now() + hours * 3600 * 1000).toISOString();

test('every page of a full shop fits on a phone', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const suffix = makeSuffix();
  const seller = await makeUser(`s${suffix}`);
  const buyer = await makeUser(`b${suffix}`);
  const category = await makeCategory(seller.token, suffix);
  const product = await makeProduct(seller.token, suffix, category.id, {
    name: `Headphone Bluetooth Noise Cancelling Super-Long-Battery-Edition-2027 ${suffix}`,
    price: 12990000,
    stock: 30,
  });
  const other = await makeProduct(seller.token, `o${suffix}`, category.id, {
    price: 9990000,
    stock: 30,
  });
  await api(
    'POST',
    '/api/flash-sales',
    {
      name: 'Payday',
      starts_at: inHours(-1),
      ends_at: inHours(5),
      variants: [
        {
          variant_id: product.variantId,
          flash_price: 9990000,
          flash_stock: 1,
        },
      ],
    },
    seller.token,
  );
  await api(
    'POST',
    '/api/bundle-deals',
    {
      name: 'Two',
      min_quantity: 2,
      percent: 10,
      starts_at: inHours(-1),
      ends_at: inHours(5),
      product_ids: [product.id, other.id],
    },
    seller.token,
  );
  for (const n of [1, 2, 3])
    await makeVoucher(seller.token, `${n}${suffix}`, {
      max_discount: 5000000,
      min_spend: 1000000,
    });
  const { id: shopId } = await api<{ id: number }>(
    'GET',
    '/api/users/_current',
    undefined,
    seller.token,
  );
  const address = await makeAddress(buyer.token);
  const fillCart = (variantId: number, quantity: number) =>
    api(
      'POST',
      '/api/cart/items',
      { variant_id: variantId, quantity },
      buyer.token,
    );
  await fillCart(other.variantId, 1);
  const order = await placeOrder(buyer.token, address.id);
  await payOrder(buyer.token, order.id);
  await fillCart(product.variantId, 3);
  await fillCart(other.variantId, 1);

  await enterApp(page, buyer.token);
  await checkPages(page, [
    '/products',
    `/products?q=${'x'.repeat(150)}`,
    `/products/${product.id}`,
    `/shops/${shopId}`,
    '/app',
    '/app/cart',
    '/app/checkout',
    '/app/orders',
    `/app/orders/${order.id}`,
    '/app/addresses',
    '/app/wishlist',
    '/app/notifications',
    '/app/chats',
    '/app/profile',
  ]);

  const shop = await (await browser.newContext()).newPage();
  await shop.setViewportSize({ width: WIDTH, height: 844 });
  await enterApp(shop, seller.token);
  await checkPages(shop, [
    '/app/seller',
    '/app/seller/orders',
    `/app/orders/${order.id}`,
    '/app/seller/products',
    '/app/seller/payouts',
    '/app/seller/reviews',
    '/app/seller/bundle-deals',
    '/app/seller/flash-sales',
    '/app/seller/vouchers',
  ]);

  const admin = await (await browser.newContext()).newPage();
  await admin.setViewportSize({ width: WIDTH, height: 844 });
  await enterApp(admin, await adminToken());
  await checkPages(admin, [
    '/app/admin/orders',
    '/app/admin/product-reports',
    '/app/admin/chat-reports',
    '/app/admin/banned-users',
    '/app/seller/categories',
  ]);
});
