import { http, HttpResponse } from 'msw';

import { db, findUserByRequest, nextId, type StoredChat } from '../db';

import { apiUrl, envelope, errorEnvelope } from './shared';

const newestFirst = () => [...db.chats.values()].sort((a, b) => b.id - a.id);
const peerOf = (chat: StoredChat, userId: number) =>
  chat.sender_id === userId ? chat.recipient_id : chat.sender_id;

const toPeer = (id: number) => {
  const user = db.users.get(id);
  return {
    id,
    username: user?.username ?? '',
    name: user?.name ?? '',
    avatar_url: user?.avatar_url ?? '',
  };
};

const cardOf = (chat: StoredChat) => {
  const product = db.products.get(chat.product_id ?? 0);
  const isTheirs =
    product?.seller_id === chat.sender_id ||
    product?.seller_id === chat.recipient_id;
  const prices = [...db.variants.values()]
    .filter((v) => v.product_id === product?.id)
    .map((v) => v.price);
  if (!product || product.status !== 'active' || !isTheirs) return null;
  return {
    id: product.id,
    name: product.name,
    image_url: product.images?.[0] ?? '',
    price: prices.length ? Math.min(...prices) : null,
  };
};

const toChat = (chat: StoredChat) => ({
  id: chat.id,
  sender_id: chat.sender_id,
  recipient_id: chat.recipient_id,
  content: chat.content,
  product_id: chat.product_id,
  product: cardOf(chat),
  has_photo: chat.has_photo,
  read_at: chat.read_at,
  created_at: chat.created_at,
});

const canWrite = (sender: number, recipient: number) =>
  [...db.products.values()].some(
    (p) => p.seller_id === recipient && p.status === 'active',
  ) ||
  newestFirst().some(
    (c) =>
      [c.sender_id, c.recipient_id].includes(sender) &&
      peerOf(c, sender) === recipient,
  ) ||
  [...db.orders.values()].some(
    (o) =>
      (o.seller_id === sender && o.user_id === recipient) ||
      (o.seller_id === recipient && o.user_id === sender),
  );

const page = <T>(request: Request, rows: T[], idOf: (row: T) => number) => {
  const query = new URL(request.url).searchParams;
  const before = Number(query.get('before_id') ?? 0);
  const limit = Number(query.get('limit') ?? 0) || 30;
  const rest = rows.filter((row) => !before || idOf(row) < before);
  return { items: rest.slice(0, limit), has_more: rest.length > limit };
};

export const chatHandlers = [
  http.get(apiUrl('/api/chats/unread-count'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return envelope({
      unread_count: newestFirst().filter(
        (c) => c.recipient_id === user.id && !c.read_at,
      ).length,
    });
  }),
  http.get(apiUrl('/api/chats'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const last = new Map<number, StoredChat>();
    const mine = newestFirst().filter((c) =>
      [c.sender_id, c.recipient_id].includes(user.id),
    );
    for (const chat of mine) {
      const peer = peerOf(chat, user.id);
      if (!last.has(peer)) last.set(peer, chat);
    }
    const { items, has_more } = page(request, [...last], ([, c]) => c.id);
    return envelope({
      items: items.map(([peer, chat]) => ({
        peer: toPeer(peer),
        last_chat: { ...toChat(chat), product: null },
        unread_count: mine.filter((c) => c.sender_id === peer && !c.read_at)
          .length,
      })),
      has_more,
    });
  }),
  http.post(apiUrl('/api/chats'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as {
      recipient_id: number;
      content?: string;
      client_message_id?: string;
      product_id?: number;
    };
    const content = (body.content ?? '').trim();
    if (!content || content.length > 2000 || !body.client_message_id)
      return errorEnvelope('invalid message', 400);
    if (body.recipient_id === user.id)
      return errorEnvelope('you cannot write to yourself', 400);
    const chat: StoredChat = {
      id: 0,
      sender_id: user.id,
      recipient_id: body.recipient_id,
      content,
      client_message_id: body.client_message_id,
      product_id: body.product_id ?? null,
      product: null,
      has_photo: false,
      read_at: null,
      created_at: new Date().toISOString(),
    };
    const stored = newestFirst().find(
      (c) =>
        c.sender_id === user.id &&
        c.client_message_id === body.client_message_id,
    );
    if (stored)
      return stored.content === content &&
        stored.recipient_id === body.recipient_id &&
        stored.product_id === chat.product_id &&
        !stored.has_photo
        ? envelope(toChat(stored))
        : errorEnvelope('client_message_id was used for another message', 409);
    if (!db.users.has(body.recipient_id))
      return errorEnvelope('not found', 404);
    if (!canWrite(user.id, body.recipient_id))
      return errorEnvelope(
        'you can write only to a shop or to your customers',
        403,
      );
    if (chat.product_id && !cardOf(chat))
      return errorEnvelope('product not found', 404);
    chat.id = nextId('chats');
    db.chats.set(chat.id, chat);
    return envelope(toChat(chat));
  }),
  http.get(apiUrl('/api/chats/photos/:id'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const chat = db.chats.get(Number(params.id));
    if (!chat?.photo || ![chat.sender_id, chat.recipient_id].includes(user.id))
      return errorEnvelope('not found', 404);
    return HttpResponse.arrayBuffer(chat.photo, {
      headers: { 'Content-Type': 'image/jpeg' },
    });
  }),
  http.post(
    apiUrl('/api/chats/:userId/photos'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const peerId = Number(params.userId);
      const form = await request.formData();
      const file = form.get('file');
      const clientId = String(form.get('client_message_id') ?? '');
      if (!file || typeof file === 'string' || !clientId)
        return errorEnvelope('invalid photo', 400);
      const stored = newestFirst().find(
        (c) => c.sender_id === user.id && c.client_message_id === clientId,
      );
      if (stored)
        return stored.has_photo && stored.recipient_id === peerId
          ? envelope(toChat(stored))
          : errorEnvelope(
              'client_message_id was used for another message',
              409,
            );
      if (peerId === user.id)
        return errorEnvelope('you cannot write to yourself', 400);
      if (!db.users.has(peerId)) return errorEnvelope('not found', 404);
      if (!canWrite(user.id, peerId))
        return errorEnvelope(
          'you can write only to a shop or to your customers',
          403,
        );
      const chat: StoredChat = {
        id: nextId('chats'),
        sender_id: user.id,
        recipient_id: peerId,
        content: '',
        client_message_id: clientId,
        product_id: null,
        product: null,
        has_photo: true,
        photo: await file.arrayBuffer(),
        read_at: null,
        created_at: new Date().toISOString(),
      };
      db.chats.set(chat.id, chat);
      return envelope(toChat(chat));
    },
  ),
  http.get(apiUrl('/api/chats/:userId'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const peerId = Number(params.userId);
    if (!db.users.has(peerId)) return errorEnvelope('not found', 404);
    const chats = newestFirst().filter(
      (c) =>
        [c.sender_id, c.recipient_id].includes(user.id) &&
        peerOf(c, user.id) === peerId,
    );
    const { items, has_more } = page(request, chats, (c) => c.id);
    return envelope({
      peer: toPeer(peerId),
      items: items.map(toChat),
      has_more,
    });
  }),
  http.put(apiUrl('/api/chats/:userId/read'), async ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const { up_to_id } = (await request.json()) as { up_to_id: number };
    for (const chat of db.chats.values()) {
      if (
        chat.recipient_id === user.id &&
        chat.sender_id === Number(params.userId) &&
        chat.id <= up_to_id
      )
        chat.read_at ??= new Date().toISOString();
    }
    return envelope(true);
  }),
];
