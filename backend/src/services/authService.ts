import bcrypt from 'bcryptjs';
import { UnauthorizedError } from '../domain/errors';
import { Role } from '../domain/types';
import { UserRepository } from '../repositories/interfaces';
import { TokenService } from './tokenService';

export interface LoginResult {
  token: string;
  userId: number;
  name: string;
  role: Role;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly tokens: TokenService,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.users.findByEmail(email);
    // Passwords are stored as bcrypt hashes; we compare hashes, never plain text.
    const passwordMatches = user !== null && (await bcrypt.compare(password, user.passwordHash));

    // Same message for "unknown email" and "wrong password", so attackers cannot probe for accounts.
    if (!user || !passwordMatches) {
      throw new UnauthorizedError('Incorrect email or password.');
    }

    return {
      token: this.tokens.sign({ id: user.id, role: user.role }),
      userId: user.id,
      name: user.name,
      role: user.role,
    };
  }
}
