import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../domain/errors';
import { AuthUser, Role } from '../domain/types';

const ROLES: readonly Role[] = ['CUSTOMER', 'STAFF', 'ADMIN'];

export interface TokenService {
  sign(user: AuthUser): string;
  /** Returns the user inside the token, or throws UnauthorizedError. */
  verify(token: string): AuthUser;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresInSeconds: number,
  ) {}

  sign(user: AuthUser): string {
    return jwt.sign({ role: user.role }, this.secret, {
      subject: String(user.id),
      expiresIn: this.expiresInSeconds,
      algorithm: 'HS256',
    });
  }

  verify(token: string): AuthUser {
    try {
      // Checks the signature and the expiry date; a forged or expired token throws.
      const payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
      const id = Number(payload.sub);
      if (!Number.isInteger(id) || !ROLES.includes(payload.role)) {
        throw new Error('Malformed token payload');
      }
      return { id, role: payload.role };
    } catch {
      throw new UnauthorizedError('The token is missing, invalid or expired.');
    }
  }
}
