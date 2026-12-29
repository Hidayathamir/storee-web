import { http, HttpResponse } from 'msw';

import {
  db,
  findUserByRequest,
  nextId,
  type StoredChat,
  type StoredChatReport,
} from '../db';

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

const refusalOf = (sender: number, recipient: number) => {
  if (db.chatBlocks.has(`${sender}:${recipient}`))
    return 'you blocked this user';
  if (db.chatBlocks.has(`${recipient}:${sender}`))
    return 'this user does not get messages from you';
  return canWrite(sender, recipient)
    ? ''
    : 'you can write only to a shop or to your customers';
};

const between = (a: number, b: number) =>
  newestFirst().filter(
    (c) => [c.sender_id, c.recipient_id].includes(a) && peerOf(c, a) === b,
  );

const toReport = (report: StoredChatReport) => ({
  id: report.id,
  reporter: toPeer(report.reporter_id),
  reported: toPeer(report.reported_id),
  reported_banned: !!db.users.get(report.reported_id)?.banned_at,
  reason: report.reason,
  note: report.note,
  resolved_at: report.resolved_at,
  created_at: report.created_at,
});

const evidenceOf = (report: StoredChatReport) =>
  between(report.reporter_id, report.reported_id)
    .filter((c) => c.id <= report.last_chat_id)
    .slice(0, 50);

// The reason an admin does not see every report is because nobody may judge their own chat.
const adminReports = (request: Request) => {
  const user = findUserByRequest(request);
  if (!user) return { error: errorEnvelope('unauthorized', 401) };
  if (!user.is_admin) return { error: errorEnvelope('forbidden', 403) };
  return {
    reports: [...db.chatReports.values()]
      .filter((r) => ![r.reporter_id, r.reported_id].includes(user.id))
      .sort((a, b) => b.id - a.id),
  };
};

const page = <T>(request: Request, rows: T[], idOf: (row: T) => number) => {
  const query = new URL(request.url).searchParams;
  const before = Number(query.get('before_id') ?? 0);
  const limit = Number(query.get('limit') ?? 0) || 30;
  const rest = rows.filter((row) => !before || idOf(row) < before);
  return { items: rest.slice(0, limit), has_more: rest.length > limit };
};

export const chatHandlers = [
  http.get(apiUrl('/api/chats/_reports'), ({ request }) => {
    const { error, reports } = adminReports(request);
    if (error) return error;
    const resolved =
      new URL(request.url).searchParams.get('resolved') === 'true';
    const { items, has_more } = page(
      request,
      reports.filter((r) => !!r.resolved_at === resolved),
      (r) => r.id,
    );
    return envelope({ items: items.map(toReport), has_more });
  }),
  http.get(apiUrl('/api/chats/_reports/:id'), ({ request, params }) => {
    const { error, reports } = adminReports(request);
    if (error) return error;
    const report = reports.find((r) => r.id === Number(params.id));
    if (!report) return errorEnvelope('not found', 404);
    return envelope({
      report: toReport(report),
      chats: evidenceOf(report).map(toChat),
    });
  }),
  http.get(
    apiUrl('/api/chats/_reports/:id/photos/:chatId'),
    ({ request, params }) => {
      const { error, reports } = adminReports(request);
      if (error) return error;
      const report = reports.find((r) => r.id === Number(params.id));
      const photo =
        report &&
        evidenceOf(report).find((c) => c.id === Number(params.chatId))?.photo;
      if (!photo) return errorEnvelope('not found', 404);
      return HttpResponse.arrayBuffer(photo, {
        headers: { 'Content-Type': 'image/jpeg' },
      });
    },
  ),
  http.put(apiUrl('/api/chats/_reports/:id/resolve'), ({ request, params }) => {
    const { error, reports } = adminReports(request);
    if (error) return error;
    const report = reports.find((r) => r.id === Number(params.id));
    if (!report) return errorEnvelope('not found', 404);
    report.resolved_at ??= new Date().toISOString();
    return envelope(true);
  }),
  http.post(
    apiUrl('/api/chats/:userId/reports'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const peerId = Number(params.userId);
      const body = (await request.json()) as { reason: string; note?: string };
      const note = (body.note ?? '').trim();
      if (
        !['spam', 'fraud', 'abuse', 'other'].includes(body.reason) ||
        note.length > 1000
      )
        return errorEnvelope('invalid report', 400);
      const chats = between(user.id, peerId).slice(0, 50);
      if (!chats.some((c) => c.sender_id === peerId))
        return errorEnvelope('this user did not write to you', 400);
      const isOpen = [...db.chatReports.values()].some(
        (r) =>
          r.reporter_id === user.id &&
          r.reported_id === peerId &&
          !r.resolved_at,
      );
      if (isOpen) return errorEnvelope('you reported this user already', 409);
      const report: StoredChatReport = {
        id: nextId('chatReports'),
        reporter_id: user.id,
        reported_id: peerId,
        last_chat_id: chats[0].id,
        reason: body.reason,
        note,
        resolved_at: null,
        created_at: new Date().toISOString(),
      };
      db.chatReports.set(report.id, report);
      return envelope(toReport(report));
    },
  ),
  http.put(apiUrl('/api/chats/:userId/block'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const peerId = Number(params.userId);
    if (peerId === user.id)
      return errorEnvelope('you cannot block yourself', 400);
    if (!db.users.has(peerId)) return errorEnvelope('not found', 404);
    db.chatBlocks.set(`${user.id}:${peerId}`, true);
    return envelope(true);
  }),
  http.delete(apiUrl('/api/chats/:userId/block'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    db.chatBlocks.delete(`${user.id}:${Number(params.userId)}`);
    return envelope(true);
  }),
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
    const refusal = refusalOf(user.id, body.recipient_id);
    if (refusal) return errorEnvelope(refusal, 403);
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
      const refusal = refusalOf(user.id, peerId);
      if (refusal) return errorEnvelope(refusal, 403);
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
    const chats = between(user.id, peerId);
    const { items, has_more } = page(request, chats, (c) => c.id);
    return envelope({
      peer: toPeer(peerId),
      blocked: db.chatBlocks.has(`${user.id}:${peerId}`),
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
