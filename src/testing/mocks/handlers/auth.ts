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
    if (body.username !== 'jane' || body.password !== 'password12345') {
      return errorEnvelope('invalid credentials', 401);
    }
    return envelope({
      id: mockUser.id,
      username: mockUser.username,
      name: mockUser.name,
      avatar_url: '',
      token: 'test-jwt-token',
      created_at: mockUser.created_at,
      updated_at: mockUser.updated_at,
    });
  }),

  http.get(apiUrl('/api/users/_current'), ({ request }) => {
    const auth = request.headers.get('Authorization') ?? '';
    if (!auth.includes('test-jwt-token')) {
      return errorEnvelope('header auth not found', 401);
    }
    return envelope(mockUser);
  }),

  http.patch(apiUrl('/api/users/_current'), async ({ request }) => {
    const body = (await request.json()) as Partial<typeof mockUser>;
    return envelope({ ...mockUser, ...body });
  }),

  http.get(apiUrl('/api/users/_verify_email'), () => {
    return envelope('verified');
  }),
];
