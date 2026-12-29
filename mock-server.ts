import { createMiddleware } from '@mswjs/http-middleware';
import cors from 'cors';
import express from 'express';
import logger from 'pino-http';

import { env } from './src/config/env';
import { initializeDb } from './src/testing/mocks/db';
import { handlers, resetMockState } from './src/testing/mocks/handlers';

const app = express();

// The reason CORS reflects any localhost origin is because the app runs on the Vite dev port while the mock server is a separate origin, so a fixed APP_URL origin blocks credentialed browser calls.
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.raw({ type: 'multipart/form-data', limit: '15mb' }));
app.use(logger());
app.use(createMiddleware(...handlers));

resetMockState();
initializeDb().then(() => {
  console.log('Mock DB initialized');
  app.listen(env.APP_MOCK_API_PORT, () => {
    console.log(
      `Mock API server started at http://localhost:${env.APP_MOCK_API_PORT}`,
    );
  });
});
