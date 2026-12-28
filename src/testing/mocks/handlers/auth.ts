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
    const duplicate = [...db.users.values()].find(
      (u) => u.email === body.email || u.username === body.username,
    );
    // The reason re-registering the fixture account replaces it is because unit tests register with the fixture credentials, so the seeded copy must not block them.
    if (duplicate && duplicate.id !== mockUser.id) {
      return errorEnvelope('email or username already exists', 409);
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

  http.get(apiUrl('/api/users/_verify_email'), () => {
    return envelope('verified');
  }),
];

// The reason this re-exports mockUser is because existing imports in sibling handler files reference the fixture user through the auth module.
export { mockUser };
