import { Router } from "express";
import { z } from "zod";
import { sanitizeBody } from "../security/sanitize.js";
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  parseCookies,
  setAuthCookies,
} from "../security/auth.js";

const NAME_REGEX = /^[\p{L}\p{M}]+(?:[\s-][\p{L}\p{M}]+)*$/u;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;

const namePartSchema = z
  .string()
  .trim()
  .min(1, "O nome é obrigatório")
  .max(50, "O nome não pode exceder 50 caracteres")
  .regex(NAME_REGEX, "O nome só pode conter letras, espaços e hífen");

const strongPasswordSchema = z
  .string()
  .min(8, "A palavra-passe deve ter pelo menos 8 caracteres")
  .max(128, "A palavra-passe não pode exceder 128 caracteres")
  .regex(PASSWORD_REGEX, "A palavra-passe deve incluir maiúscula, minúscula, número e símbolo");

const credentials = z.object({ email: z.string().email(), password: z.string().min(1) });
const registerSchema = z
  .object({
    firstName: namePartSchema,
    lastName: namePartSchema,
    email: z.string().email(),
    password: strongPasswordSchema,
  })
  .strict();

const profileSchema = z
  .object({
    firstName: namePartSchema,
    lastName: namePartSchema,
  })
  .strict();

export function authRoutes(service, auth, env) {
  const router = Router();

  const respondWithSession = (res, status, result) => {
    if (result.session) setAuthCookies(res, result.session, env);
    const { session: _session, ...payload } = result;
    return res.status(status).json(payload);
  };

  router.post("/register", async (req, res, next) => {
    try {
      const input = { ...sanitizeBody(req.body), password: req.body.password };
      const result = await service.register(registerSchema.parse(input));
      return respondWithSession(res, 201, result);
    } catch (e) {
      return next(e);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const result = await service.login(credentials.parse(req.body));
      return respondWithSession(res, 200, result);
    } catch (e) {
      return next(e);
    }
  });

  router.post("/refresh", async (req, res, next) => {
    try {
      const refreshToken = parseCookies(req.get("cookie"))[REFRESH_COOKIE];
      const result = await service.refresh(refreshToken);
      return respondWithSession(res, 200, result);
    } catch (e) {
      clearAuthCookies(res, env);
      return next(e);
    }
  });

  router.post("/logout", (req, res) => {
    clearAuthCookies(res, env);
    return res.status(204).end();
  });

  router.post("/forgot-password", async (req, res, next) => {
    try {
      const { email } = z.object({ email: z.string().email() }).parse(req.body);
      return res.json(await service.forgotPassword(email));
    } catch (e) {
      return next(e);
    }
  });

  router.post("/reset-password", async (req, res, next) => {
    try {
      const input = z
        .object({
          accessToken: z.string().min(1),
          refreshToken: z.string().min(1),
          password: strongPasswordSchema,
        })
        .parse(req.body);
      return res.json(await service.resetPassword(input));
    } catch (e) {
      return next(e);
    }
  });

  router.get("/me", auth, async (req, res, next) => {
    try {
      return res.json(
        await service.me(req.user.sub, {
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
          aal: req.aal,
          email: req.user.email,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.patch("/profile", auth, async (req, res, next) => {
    try {
      const input = profileSchema.parse(sanitizeBody(req.body));
      return res.json(
        await service.updateProfile({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
          userId: req.user.sub,
          email: req.user.email,
          ...input,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.get("/mfa/factors", auth, async (req, res, next) => {
    try {
      return res.json(
        await service.listMfaFactors({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.post("/mfa/enroll", auth, async (req, res, next) => {
    try {
      const input = z
        .object({ friendlyName: z.string().trim().min(1).max(60).optional() })
        .parse(sanitizeBody(req.body || {}));
      return res.status(201).json(
        await service.enrollMfaTotp({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
          friendlyName: input.friendlyName,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.post("/mfa/verify", auth, async (req, res, next) => {
    try {
      const input = z
        .object({
          factorId: z.string().min(1),
          code: z
            .string()
            .trim()
            .regex(/^\d{6}$/, "O código MFA deve ter 6 dígitos"),
        })
        .parse(req.body);
      const result = await service.verifyMfaTotp({
        accessToken: req.authToken,
        refreshToken: req.refreshToken,
        userId: req.user.sub,
        ...input,
      });
      return respondWithSession(res, 200, result);
    } catch (e) {
      return next(e);
    }
  });

  router.delete("/mfa/factors/:factorId", auth, async (req, res, next) => {
    try {
      return res.json(
        await service.unenrollMfaFactor({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
          factorId: req.params.factorId,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.get("/passkeys", auth, async (req, res, next) => {
    try {
      return res.json(
        await service.listPasskeys({ accessToken: req.authToken, refreshToken: req.refreshToken }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.post("/passkeys/register/start", auth, async (req, res, next) => {
    try {
      return res.json(
        await service.startPasskeyRegistration({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.post("/passkeys/register/verify", auth, async (req, res, next) => {
    try {
      const input = z
        .object({
          challengeId: z.string().min(1),
          credential: z.record(z.string(), z.unknown()),
          friendlyName: z.string().trim().min(1).max(120).optional(),
        })
        .parse(req.body);
      return res.status(201).json(
        await service.verifyPasskeyRegistration({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
          ...input,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.delete("/passkeys/:passkeyId", auth, async (req, res, next) => {
    try {
      return res.json(
        await service.deletePasskey({
          accessToken: req.authToken,
          refreshToken: req.refreshToken,
          passkeyId: req.params.passkeyId,
        }),
      );
    } catch (e) {
      return next(e);
    }
  });

  router.post("/passkeys/login/start", async (req, res, next) => {
    try {
      return res.json(await service.startPasskeyLogin());
    } catch (e) {
      return next(e);
    }
  });

  router.post("/passkeys/login/verify", async (req, res, next) => {
    try {
      const input = z
        .object({
          challengeId: z.string().min(1),
          credential: z.record(z.string(), z.unknown()),
        })
        .parse(req.body);
      const result = await service.verifyPasskeyLogin(input);
      return respondWithSession(res, 200, result);
    } catch (e) {
      return next(e);
    }
  });

  return router;
}
