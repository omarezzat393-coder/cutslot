import { Request, RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../domain/errors';
import { AuthUser, Role } from '../domain/types';
import { TokenService } from '../services/tokenService';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const BEARER_PREFIX = 'Bearer ';

/** 401 gate: every protected route needs a valid "Authorization: Bearer <token>" header. */
export function authenticate(tokens: TokenService, isActiveUser?: (user: AuthUser) => Promise<boolean>): RequestHandler {
  return async (req, _res, next) => {
    const header = req.header('Authorization');
    if (!header || !header.startsWith(BEARER_PREFIX)) {
      throw new UnauthorizedError();
    }
    req.user = tokens.verify(header.slice(BEARER_PREFIX.length));
    if (isActiveUser && !await isActiveUser(req.user)) throw new UnauthorizedError('Account is inactive.');
    next();
  };
}

/** 403 gate: the logged-in user must have one of the listed roles. */
export function requireRole(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!allowed.includes(currentUser(req).role)) {
      throw new ForbiddenError();
    }
    next();
  };
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}
