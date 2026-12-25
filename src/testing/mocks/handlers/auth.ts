import { http } from 'msw';

import { apiUrl, envelope, errorEnvelope, mockUser } from './shared';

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
    return envelope({
      ...mockUser,
      username: body.username,
      name: body.name,
      email: body.email,
    });
  }),

  http.post(apiUrl('/api/users/_login'), async ({ request }) => {
    const body = (await request.json()) as {
      username: string;
      password: string;
    };
    if (body.username !== 'rizky_pratama' || body.password !== 'password1234') {
      return errorEnvelope('invalid credentials', 401);
    }
    return envelope({
      id: mockUser.id,
      username: mockUser.username,
      name: mockUser.name,
      avatar_url: '',
      is_seller: mockUser.is_seller ?? false,
      token: 'test-jwt-token',
      created_at: mockUser.created_at,
      updated_at: mockUser.updated_at,
    });
  }),

  http.get(apiUrl('/api/users/_current'), ({ request }) => {
    const auth = request.headers.get('Authorization') ?? '';
    const cookie = request.headers.get('Cookie') ?? '';
    if (!auth.includes('test-jwt-token') && !cookie.includes('access_token=')) {
      return errorEnvelope('unauthorized', 401);
    }
    return envelope(mockUser);
  }),
  http.post(apiUrl('/api/users/_logout'), () => envelope('logged out')),

  http.post(apiUrl('/api/users/_current/avatar'), async ({ request }) => {
    const form = await request.formData();
    const file = form.get('file') as File | null;
    if (!file || !file.type.startsWith('image/')) {
      return errorEnvelope('image content type required', 400);
    }
    return envelope({
      ...mockUser,
      avatar_url: 'http://localhost:23001/image/avatar-test.png',
    });
  }),

  http.patch(apiUrl('/api/users/_current'), async ({ request }) => {
    const body = (await request.json()) as Partial<typeof mockUser>;
    return envelope({ ...mockUser, ...body });
  }),

  http.get(apiUrl('/api/users/_verify_email'), () => {
    return envelope('verified');
  }),
];
