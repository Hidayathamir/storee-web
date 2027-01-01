import { HttpResponse, http } from 'msw';

import type { User } from '@/types/api';

import { db, findUserByRequest, nextId, type StoredUser } from '../db';

import { apiUrl, envelope, errorEnvelope, mockUser } from './shared';

// The reason public user strips the stored password is because the real API never returns credentials, so responses must not leak the mock password field.
function publicUser(user: StoredUser): User {
  const { password, ...rest } = user;
  void password;
  return rest;
}

export const adminError = (request: Request) => {
  const user = findUserByRequest(request);
  if (!user) return errorEnvelope('unauthorized', 401);
  return user.is_admin ? null : errorEnvelope('admin access required', 403);
};

const moveProducts = (sellerId: number, from: string, to: string) => {
  for (const product of db.products.values())
    if (product.seller_id === sellerId && product.status === from)
      product.status = to;
};

export const authHandlers = [
  http.post(apiUrl('/api/users'), async ({ request }) => {
    const body = (await request.json()) as {
      email: string;
      name: string;
      username: string;
      password: string;
    };
    if (!body.username || !body.email || !body.password) {
      return errorEnvelope('invalid request', 400);
    }
    if (!/^[A-Za-z0-9._]{3,30}$/.test(body.username))
      return errorEnvelope(
        'use 3 to 30 letters, digits, dots or underscores for the username',
        400,
      );
    const duplicate = [...db.users.values()].find(
      (u) => u.email === body.email || u.username === body.username,
    );
    // The reason re-registering the fixture account replaces it is because unit tests register with the fixture credentials, so the seeded copy must not block them.
    if (duplicate && duplicate.id !== mockUser.id) {
      return errorEnvelope('registration conflict', 409);
    }
    if (duplicate) db.users.delete(duplicate.id);
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: nextId('users'),
      username: body.username,
      name: body.name ?? '',
      email: body.email,
      password: body.password,
      avatar_url: '',
      bio: '',
      email_verified_at: null,
      is_seller: false,
      created_at: now,
      updated_at: now,
    };
    db.users.set(user.id, user);
    return envelope(publicUser(user));
  }),

  http.post(apiUrl('/api/users/_login'), async ({ request }) => {
    const body = (await request.json()) as {
      username: string;
      password: string;
    };
    const user = [...db.users.values()].find(
      (u) => u.username === body.username,
    );
    if (!user || user.password !== body.password) {
      return errorEnvelope('invalid credentials', 401);
    }
    if (user.banned_at)
      return errorEnvelope(`Your account is banned: ${user.ban_reason}`, 403);
    const token = `test-jwt-token-${user.id}`;
    const headers: Record<string, string> = {
      'Set-Cookie': `access_token=${token}; Max-Age=3600; Path=/; HttpOnly; SameSite=Lax`,
    };
    return HttpResponse.json(
      {
        data: {
          id: user.id,
          username: user.username,
          name: user.name,
          avatar_url: user.avatar_url,
          is_seller: user.is_seller ?? false,
          is_admin: user.is_admin ?? false,
          token,
          created_at: user.created_at,
          updated_at: user.updated_at,
        },
        paging: null,
        error_message: '',
        error_detail: '',
      },
      { headers },
    );
  }),

  http.get(apiUrl('/api/users/_banned'), ({ request }) => {
    const error = adminError(request);
    if (error) return error;
    const items = [...db.users.values()]
      .filter((user) => user.banned_at)
      .sort((a, b) => b.id - a.id)
      .map(({ id, username, name, avatar_url, ban_reason, banned_at }) => ({
        id,
        username,
        name,
        avatar_url,
        reason: ban_reason,
        banned_at,
      }));
    return envelope({ items, has_more: false });
  }),
  http.put(apiUrl('/api/users/:id/ban'), async ({ request, params }) => {
    const error = adminError(request);
    if (error) return error;
    const reason = ((await request.json()) as { reason: string }).reason.trim();
    const user = db.users.get(Number(params.id));
    if (!reason || reason.length > 500)
      return errorEnvelope('invalid reason', 400);
    if (!user) return errorEnvelope('not found', 404);
    if (user.is_admin) return errorEnvelope('you cannot ban an admin', 403);
    if (user.banned_at)
      return errorEnvelope('this user is already banned', 409);
    user.banned_at = new Date().toISOString();
    user.ban_reason = reason;
    moveProducts(user.id, 'active', 'banned');
    return envelope(true);
  }),
  http.delete(apiUrl('/api/users/:id/ban'), ({ request, params }) => {
    const error = adminError(request);
    if (error) return error;
    const user = db.users.get(Number(params.id));
    if (!user) return errorEnvelope('not found', 404);
    delete user.banned_at;
    delete user.ban_reason;
    moveProducts(user.id, 'banned', 'active');
    return envelope(true);
  }),

  http.get(apiUrl('/api/users/_current'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return envelope(publicUser(user));
  }),
  http.post(apiUrl('/api/users/_logout'), () =>
    HttpResponse.json(
      { data: 'logged out', paging: null, error_message: '', error_detail: '' },
      {
        headers: {
          'Set-Cookie':
            'access_token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax',
        },
      },
    ),
  ),

  http.post(apiUrl('/api/users/_current/avatar'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const form = await request.formData();
    const file = form.get('file') as File | null;
    if (!file || !file.type.startsWith('image/')) {
      return errorEnvelope('image content type required', 400);
    }
    user.avatar_url = 'http://localhost:8080/image/avatar-test.png';
    user.updated_at = new Date().toISOString();
    return envelope(publicUser(user));
  }),

  http.patch(apiUrl('/api/users/_current'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as Partial<
      User & { password?: string; current_password?: string }
    >;
    if (body.password) {
      if (body.current_password !== user.password) {
        return errorEnvelope('invalid current password', 401);
      }
      user.password = body.password;
    }
    if (body.name !== undefined) user.name = body.name;
    if (body.avatar_url !== undefined) user.avatar_url = body.avatar_url;
    if (body.bio !== undefined) user.bio = body.bio;
    user.updated_at = new Date().toISOString();
    return envelope(publicUser(user));
  }),

  http.post(apiUrl('/api/users/_forgot_password'), () => envelope('ok')),
  // The reason the mock token holds the old password is because a link must end when the password changes, as in the real API.
  http.post(apiUrl('/api/users/_reset_password'), async ({ request }) => {
    const { token, password } = (await request.json()) as {
      token: string;
      password: string;
    };
    const [email, oldPassword] = token.split('~');
    const user = [...db.users.values()].find(
      (u) => u.email === email && u.password === oldPassword,
    );
    if (!user)
      return errorEnvelope('this link is expired or was used already', 400);
    user.password = password;
    return envelope('ok');
  }),

  http.get(apiUrl('/api/users/_verify_email'), () => {
    return envelope('verified');
  }),
];

// The reason this re-exports mockUser is because existing imports in sibling handler files reference the fixture user through the auth module.
export { mockUser };
