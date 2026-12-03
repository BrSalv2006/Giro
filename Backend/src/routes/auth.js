import { Router } from 'express';
import { z } from 'zod';
import { sanitizeBody } from '../security/sanitize.js';
import { REFRESH_COOKIE, clearAuthCookies, parseCookies, setAuthCookies } from '../security/auth.js';

const credentials = z.object({ email: z.string().email(), password: z.string().min(8) });
const registerSchema = z.object({
  nome: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  papel: z.enum(['P01', 'P02', 'P03', 'P04', 'P05']).optional(),
});

export function authRoutes(service, auth, env) {
  const router = Router();

  const respondWithSession = (res, status, result) => {
    if (result.session) setAuthCookies(res, result.session, env);
    const { session: _session, ...payload } = result;
    return res.status(status).json(payload);
  };

  router.post('/register', async (req, res, next) => {
    try {
      const input = { ...sanitizeBody(req.body), password: req.body.password };
      const result = await service.register(registerSchema.parse(input));
      return respondWithSession(res, 201, result);
    } catch (e) {
      return next(e);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const result = await service.login(credentials.parse(req.body));
      return respondWithSession(res, 200, result);
    } catch (e) {
      return next(e);
    }
  });

  router.post('/refresh', async (req, res, next) => {
    try {
      const refreshToken = parseCookies(req.get('cookie'))[REFRESH_COOKIE];
      const result = await service.refresh(refreshToken);
      return respondWithSession(res, 200, result);
    } catch (e) {
      clearAuthCookies(res, env);
      return next(e);
    }
  });

  router.post('/logout', (req, res) => {
    clearAuthCookies(res, env);
    return res.status(204).end();
  });

  router.post('/forgot-password', async (req, res, next) => {
    try {
      const { email } = z.object({ email: z.string().email() }).parse(req.body);
      return res.json(await service.forgotPassword(email));
    } catch (e) {
      return next(e);
    }
  });

  router.post('/reset-password', async (req, res, next) => {
    try {
      const input = z.object({
        accessToken: z.string().min(1),
        refreshToken: z.string().min(1),
        password: z.string().min(8),
      }).parse(req.body);
      return res.json(await service.resetPassword(input));
    } catch (e) {
      return next(e);
    }
  });

  router.get('/me', auth, async (req, res, next) => {
    try {
      return res.json(await service.me(req.user.sub));
    } catch (e) {
      return next(e);
    }
  });

  return router;
}
