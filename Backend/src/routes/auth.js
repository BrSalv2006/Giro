import { Router } from 'express';
import { z } from 'zod';
import { sanitizeBody } from '../security/sanitize.js';

const credentials = z.object({ email: z.string().email(), password: z.string().min(8) });
export function authRoutes(service, authenticate) {
  const router = Router();
  router.post('/register', async (req, res, next) => { try { const input = { ...sanitizeBody(req.body), password: req.body.password }; res.status(201).json(await service.register(z.object({ nome: z.string().min(1), email: z.string().email(), password: z.string().min(8), papel: z.enum(['P01','P02','P03','P04','P05']).optional() }).parse(input))); } catch (e) { next(e); } });
  router.post('/login', async (req, res, next) => { try { res.json(await service.login(credentials.parse(req.body))); } catch (e) { next(e); } });
  if (authenticate) {
    router.patch('/profile', authenticate, async (req, res, next) => {
      try {
        const input = z.object({
          nome: z.string().trim().min(1).optional(),
          email: z.string().email().optional(),
        }).parse(sanitizeBody(req.body));
        res.json(await service.updateProfile(req.user.sub, input));
      } catch (e) {
        next(e);
      }
    });
    router.post('/instances', authenticate, async (req, res, next) => {
      try {
        const input = z.object({ nome: z.string().trim().min(1), descricao: z.string().trim().optional() }).parse(sanitizeBody(req.body));
        res.status(201).json(await service.createInstance(req.user.sub, input));
      } catch (e) {
        next(e);
      }
    });
    router.post('/instances/request', authenticate, async (req, res, next) => {
      try {
        const input = z.object({ codigo: z.string().trim().min(6) }).parse(sanitizeBody(req.body));
        res.status(201).json(await service.requestInstanceJoin(req.user.sub, input.codigo));
      } catch (e) {
        next(e);
      }
    });
    router.get('/instances/lookup', authenticate, async (req, res, next) => {
      try {
        const codigo = typeof req.query.codigo === 'string' ? req.query.codigo.trim() : '';
        if (codigo.length < 6) throw Object.assign(new Error('Indique um identificador válido'), { status: 400 });
        res.json(await service.lookupInstance(codigo));
      } catch (e) {
        next(e);
      }
    });
    router.get('/instances/:instanceId/requests', authenticate, async (req, res, next) => {
      try {
        res.json(await service.listInstanceRequests(req.user.sub, req.params.instanceId));
      } catch (e) {
        next(e);
      }
    });
    router.patch('/instances/:instanceId/requests/:memberId', authenticate, async (req, res, next) => {
      try {
        const input = z.object({ estado: z.enum(['APROVADO', 'RECUSADO']) }).parse(sanitizeBody(req.body));
        res.json(await service.reviewInstanceRequest(req.user.sub, req.params.instanceId, req.params.memberId, input.estado));
      } catch (e) {
        next(e);
      }
    });
  }
  return router;
}
