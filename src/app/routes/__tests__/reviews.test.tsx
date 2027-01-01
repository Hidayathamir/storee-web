import { http } from 'msw';

import SellerReviewsRoute from '@/app/routes/app/seller/reviews';
import OrderDetailRoute from '@/app/routes/app/store/order-detail';
import ProductDetailRoute from '@/app/routes/product-detail';
import { markSession } from '@/lib/session';
import { db } from '@/testing/mocks/db';
import {
  apiUrl,
  envelope,
  errorEnvelope,
} from '@/testing/mocks/handlers/shared';
import { server } from '@/testing/mocks/server';
import {
  fireEvent,
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';
import { shrinkPhoto } from '@/utils/shrink-photo';

vi.mock('@/utils/shrink-photo', () => ({
  shrinkPhoto: vi.fn(async (file: File) => {
    if (!file.type.startsWith('image/')) throw new Error('no photo');
    return new Blob(['small']);
  }),
}));

const product = { path: '/products/:productId', url: '/products/1' };
const now = '2026-01-01T00:00:00Z';
const photo = (id: number) => ({ id, url: `https://cdn.example/${id}.jpg` });

const addReview = (id: number, change = {}) =>
  db.reviews.set(id, {
    id,
    product_id: 1,
    user_id: 2,
    rating: 2,
    review_text: `Text ${id}`,
    created_at: now,
    updated_at: now,
    ...change,
  });

beforeEach(() => {
  document.cookie = 'access_token=test-jwt-token';
  markSession();
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
  db.users.set(2, {
    ...db.users.get(1)!,
    id: 2,
    name: 'Budi',
    is_admin: false,
  });
  db.products.set(1, { ...db.products.get(1)!, seller_id: 2 });
  const order = [...db.orders.values()][0];
  db.orders.set(50, {
    ...order,
    id: 50,
    user_id: 1,
    status: 'completed',
    items: [{ ...order.items[0], product_id: 1 }],
  });
});

test('a buyer sends a review with stars, text and photos', async () => {
  const sent: string[] = [];
  server.use(
    http.post(apiUrl('/api/products/1/reviews/:id/photos'), ({ params }) => {
      sent.push(String(params.id));
      return envelope({});
    }),
  );
  await renderApp(<ProductDetailRoute />, product);
  const form = await screen.findByRole('form', { name: 'Write a review' });
  await userEvent.click(
    within(form).getByRole('button', { name: /add review/i }),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(/select a rating/i);
  expect(db.reviews.size).toBe(0);

  await userEvent.click(screen.getByRole('button', { name: '4 stars' }));
  await userEvent.type(screen.getByLabelText(/review \(optional\)/i), 'Solid');
  const files = [1, 2, 3, 4, 5, 6].map(
    (n) => new File(['x'], `${n}.png`, { type: 'image/png' }),
  );
  const input = screen.getByLabelText('Review photo files');
  fireEvent.change(input, { target: { files: files.slice(0, 1) } });
  expect(await screen.findByText(/photos \(1 of 5\)/i)).toBeInTheDocument();
  fireEvent.change(input, {
    target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
  });
  expect(
    await screen.findByText('notes.txt is not a photo.'),
  ).toBeInTheDocument();
  fireEvent.change(input, { target: { files } });
  expect(await screen.findByText(/photos \(5 of 5\)/i)).toBeInTheDocument();
  expect(shrinkPhoto).toHaveBeenCalledTimes(6);
  expect(
    screen.queryByRole('button', { name: 'Add photo' }),
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }));

  await userEvent.dblClick(screen.getByRole('button', { name: /add review/i }));
  expect(
    await screen.findByRole('button', { name: 'Edit' }),
  ).toBeInTheDocument();
  expect(db.reviews.size).toBe(1);
  const review = [...db.reviews.values()][0];
  expect([review.rating, review.review_text]).toEqual([4, 'Solid']);
  expect([...db.notifications.values()].at(-1)).toMatchObject({
    user_id: 2,
    type: 'review_received',
    message: `A buyer gave ${db.products.get(1)!.name} 4 of 5 stars.`,
    product_id: 1,
  });
  expect(sent).toEqual(Array(4).fill(String(review.id)));
  expect(screen.queryByRole('form')).not.toBeInTheDocument();
});

test('the author changes the review and removes a photo', async () => {
  addReview(5, { user_id: 1, photos: [photo(8), photo(9)] });
  const removed: string[] = [];
  server.use(
    http.delete(
      apiUrl('/api/products/1/reviews/5/photos/:photoId'),
      ({ params }) => void removed.push(String(params.photoId)),
    ),
  );
  await renderApp(<ProductDetailRoute />, product);
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  const text = screen.getByLabelText(/review \(optional\)/i);
  expect(text).toHaveValue('Text 5');
  await userEvent.clear(text);
  await userEvent.type(text, 'Changed');
  await userEvent.click(screen.getByRole('button', { name: '5 stars' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save review' }));
  expect(await screen.findByText('Changed')).toBeInTheDocument();
  expect(removed).toEqual(['8']);
  expect(db.reviews.get(5)!.rating).toBe(5);

  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('No reviews yet')).toBeInTheDocument();
  confirm.mockRestore();
});

// The reason the calls are recorded is because a second try must not repeat a step that worked.
const failOnePhoto = (failAt: number) => {
  const calls: string[] = [];
  let count = 0;
  server.use(
    http.all(apiUrl('/api/products/1/reviews*'), ({ request }) => {
      if (request.method !== 'GET')
        calls.push(
          `${request.method} ${new URL(request.url).pathname.split('/reviews')[1]}`,
        );
    }),
    http.post(apiUrl('/api/products/1/reviews/:id/photos'), ({ params }) => {
      count += 1;
      if (count === failAt) return errorEnvelope('storage is down', 500);
      const review = db.reviews.get(Number(params.id))!;
      review.photos = [...(review.photos ?? []), photo(20 + count)];
      return envelope({});
    }),
  );
  return calls;
};
const pickPhotos = (...names: string[]) =>
  fireEvent.change(screen.getByLabelText('Review photo files'), {
    target: {
      files: names.map((name) => new File(['x'], name, { type: 'image/png' })),
    },
  });

test('a new review keeps the photo that failed, and sends only that one again', async () => {
  const calls = failOnePhoto(2);
  await renderApp(<ProductDetailRoute />, product);
  await userEvent.click(await screen.findByRole('button', { name: '4 stars' }));
  pickPhotos('1.png', '2.png');
  expect(await screen.findByText(/photos \(2 of 5\)/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Add review' }));
  await userEvent.click(
    await screen.findByRole('button', { name: 'Save review' }),
  );
  expect(
    await screen.findByRole('link', { name: 'Open photo 2 of 2' }),
  ).toBeInTheDocument();
  const id = [...db.reviews.keys()][0];
  expect(calls.filter((call) => call.endsWith('photos'))).toHaveLength(3);
  expect(db.reviews.size).toBe(1);
  expect(db.reviews.get(id)!.photos!.map((p) => p.id)).toEqual([21, 23]);
});

test('a second try after a failed photo never deletes a kept photo', async () => {
  addReview(5, { user_id: 1, photos: [photo(8), photo(9)] });
  const calls = failOnePhoto(1);
  await renderApp(<ProductDetailRoute />, product);
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  pickPhotos('3.png');
  expect(await screen.findByText(/photos \(2 of 5\)/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Save review' }));
  await waitFor(() => expect(calls).toContain('POST /5/photos'));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Save review' })).toBeEnabled(),
  );
  expect(screen.getByText(/photos \(2 of 5\)/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Save review' }));
  expect(
    await screen.findByRole('link', { name: 'Open photo 2 of 2' }),
  ).toHaveAttribute('href', photo(22).url);
  expect(calls.filter((call) => call.startsWith('DELETE'))).toEqual([
    'DELETE /5/photos/8',
  ]);
  expect(db.reviews.get(5)!.photos!.map((p) => p.id)).toEqual([9, 22]);
});

test('a photo that is gone already is not deleted twice', async () => {
  addReview(5, { user_id: 1, photos: [photo(8)] });
  let deletes = 0;
  server.use(
    http.delete(apiUrl('/api/products/1/reviews/5/photos/8'), () => {
      deletes += 1;
      db.reviews.get(5)!.photos = [];
      return errorEnvelope('the answer is lost', 500);
    }),
  );
  await renderApp(<ProductDetailRoute />, product);
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save review' }));
  await waitFor(() => expect(deletes).toBe(1));
  expect(
    await screen.findByText('Storee has a problem. Try again in a moment.'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Save review' }));
  expect(
    await screen.findByRole('button', { name: 'Edit' }),
  ).toBeInTheDocument();
  expect(deletes).toBe(1);
});

test('only a buyer who received the product gets the form', async () => {
  db.orders.clear();
  await renderApp(<ProductDetailRoute />, product);
  expect(
    await screen.findByText(/you can write a review after you receive/i),
  ).toBeInTheDocument();
  expect(screen.queryByRole('form')).not.toBeInTheDocument();
});

test('the own review is shown once, above newer reviews', async () => {
  addReview(5, { user_id: 1 });
  addReview(6);
  await renderApp(<ProductDetailRoute />, product);
  const own = await screen.findByRole('list', { name: 'Your review' });
  expect(within(own).getByText('Text 5')).toBeInTheDocument();
  expect(await screen.findByText('Text 6')).toBeInTheDocument();
  expect(screen.getAllByText('Text 5')).toHaveLength(1);
});

test('other users only read the review', async () => {
  addReview(5, { photos: [photo(8)], seller_reply: 'Sorry!' });
  await renderApp(<ProductDetailRoute />, product);
  expect(await screen.findByText('Text 5')).toBeInTheDocument();
  expect(screen.getByText('Budi', { selector: 'p' })).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Open photo 1 of 1' }),
  ).toHaveAttribute('href', photo(8).url);
  expect(screen.getByText('Reply from the seller')).toBeInTheDocument();
  expect(screen.getByText('Sorry!')).toBeInTheDocument();
  for (const name of ['Edit', 'Delete', 'Reply', 'Change reply'])
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
});

test('an admin can delete a review, but not change it', async () => {
  db.users.set(1, { ...db.users.get(1)!, is_admin: true });
  addReview(5);
  await renderApp(<ProductDetailRoute />, product);
  expect(
    await screen.findByRole('button', { name: 'Delete' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Edit' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Reply' }),
  ).not.toBeInTheDocument();
});

test('a seller answers a review of the shop', async () => {
  db.products.set(1, { ...db.products.get(1)!, seller_id: 1 });
  addReview(5);
  addReview(6, { seller_reply: 'Done before' });
  await renderApp(<SellerReviewsRoute />);
  expect(await screen.findByText('Text 5')).toBeInTheDocument();
  expect(screen.queryByText('Text 6')).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: db.products.get(1)!.name }),
  ).toHaveAttribute('href', '/products/1');
  await userEvent.click(screen.getByRole('button', { name: 'Reply' }));
  await userEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  expect(await screen.findByText('Required')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/your reply/i), 'Thank you');
  await userEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  expect(
    await screen.findByText('No reviews wait for a reply'),
  ).toBeInTheDocument();
  expect(screen.getByText('Reply saved')).toBeInTheDocument();
  expect(db.reviews.get(5)!.seller_reply).toBe('Thank you');
  expect([...db.notifications.values()].at(-1)).toMatchObject({
    user_id: 2,
    type: 'review_replied',
    product_id: 1,
    order_id: 0,
  });

  await userEvent.click(screen.getByLabelText('Only without a reply'));
  expect(await screen.findByText('Done before')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Change reply' })).toHaveLength(
    2,
  );
});

test('a seller cannot review their own product', async () => {
  db.products.set(1, { ...db.products.get(1)!, seller_id: 1 });
  await renderApp(<ProductDetailRoute />, product);
  expect(await screen.findByText('No reviews yet')).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole('form')).not.toBeInTheDocument(),
  );
});

test('a completed order links to the review', async () => {
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/50',
  });
  expect(
    await screen.findByRole('link', { name: 'Write a review' }),
  ).toHaveAttribute('href', '/products/1#reviews');
});

test('an order of a product that the buyer reviewed shows that review', async () => {
  addReview(5, { user_id: 1 });
  await renderApp(<OrderDetailRoute />, {
    path: '/app/orders/:orderId',
    url: '/app/orders/50',
  });
  expect(
    await screen.findByRole('link', { name: 'See your review' }),
  ).toHaveAttribute('href', '/products/1#reviews');
});

test('anyone can filter the reviews by stars and by photos', async () => {
  addReview(5, { rating: 5 });
  addReview(6, { rating: 2, user_id: 3 });
  addReview(7, { rating: 2, user_id: 4, photos: [photo(8)] });
  await renderApp(<ProductDetailRoute />, product);
  expect(await screen.findByText('Text 5')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: '2 stars (2)' }));
  expect(await screen.findByText('Text 6')).toBeInTheDocument();
  expect(screen.getByText('Text 7')).toBeInTheDocument();
  expect(screen.queryByText('Text 5')).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'With photos (1)' }),
  );
  await waitFor(() =>
    expect(screen.queryByText('Text 6')).not.toBeInTheDocument(),
  );
  expect(await screen.findByText('Text 7')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: '3 stars (0)' }),
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'All (3)' }));
  expect(await screen.findByText('Text 5')).toBeInTheDocument();
});
