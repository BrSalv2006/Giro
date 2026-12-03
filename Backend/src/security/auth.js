import jwt from 'jsonwebtoken';

export const ACCESS_COOKIE = 'giro_access_token';
export const REFRESH_COOKIE = 'giro_refresh_token';

const cookieBase = (env) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env?.NODE_ENV === 'production',
});

export function parseCookies(header) {
  if (!header) return {};
  return Object.fromEntries(
    header.split(';').map((part) => {
      const idx = part.indexOf('=');
      if (idx < 0) return [part.trim(), ''];
      return [part.slice(0, idx).trim(), decodeURIComponent(part.slice(idx + 1).trim())];
    }),
  );
}

export function setAuthCookies(res, { accessToken, refreshToken }, env) {
  const base = cookieBase(env);
  if (accessToken) {
    res.cookie(ACCESS_COOKIE, accessToken, { ...base, path: '/api/v1', maxAge: 60 * 60 * 1000 });
  }
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE, refreshToken, { ...base, path: '/api/v1/auth', maxAge: 7 * 24 * 60 * 60 * 1000 });
  }
}

export function clearAuthCookies(res, env) {
  const base = cookieBase(env);
  res.clearCookie(ACCESS_COOKIE, { ...base, path: '/api/v1' });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: '/api/v1/auth' });
}

export function extractToken(req) {
  const header = req.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return parseCookies(req.get('cookie'))[ACCESS_COOKIE] || null;
}

export function signToken(user, secret) {
  const id = user.idUtilizador ?? user.id;
  return jwt.sign({ sub: id, papel: user.papel, email: user.email }, secret, { expiresIn: '60m' });
}

export function authenticate(secretOrOptions) {
  const options = typeof secretOrOptions === 'string' ? { jwtSecret: secretOrOptions } : secretOrOptions;
  const { jwtSecret, supabase, repo } = options;

  return async (req, res, next) => {
    const token = extractToken(req);
    if (!token) return res.status(401).json({ error: 'Token de autenticação necessário' });

    let claims = null;
    if (supabase) {
      try {
        const { data, error } = await supabase.auth.getClaims(token);
        if (!error && data?.claims?.sub) claims = data.claims;
      } catch {
        // Fallback only allowed when jwtSecret is configured (e.g. non-Supabase test tokens)
      }
    }
    if (!claims && jwtSecret) {
      try {
        claims = jwt.verify(token, jwtSecret);
      } catch {
        claims = null;
      }
    }
    if (!claims) return res.status(401).json({ error: 'Token inválido ou expirado' });

    if (repo) {
      let user = claims.sub ? await repo.findById('Utilizador', claims.sub) : null;
      if (!user && claims.email) user = await repo.findUserByEmail(claims.email);
      if (!user || user.ativo === false) {
        return res.status(403).json({ error: 'Conta desativada' });
      }
      req.user = { sub: user.idUtilizador ?? user.id, papel: user.papel, email: user.email };
    } else {
      req.user = claims;
    }
    return next();
  };
}

export function requireRoles(...roles) {
  return (req, res, next) => (roles.includes(req.user?.papel) ? next() : res.status(403).json({ error: 'Permissão insuficiente' }));
}
