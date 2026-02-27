// Mock heavy modules before any imports so Jest doesn't try to load them
jest.mock('prisma/prisma.service', () => ({ PrismaService: class {} }), {
  virtual: true,
});
jest.mock('@prisma/client', () => ({ PrismaClient: class {} }), {
  virtual: true,
});

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const bcrypt = require('bcryptjs') as typeof import('bcryptjs');

// ─── Stub helpers ──────────────────────────────────────────────────────────────

const HASHED =
  '$2a$10$fixedHashForTesting.................................................';

/**
 * Creates a minimal UserService stub.
 * Provide `storedUser` to simulate a pre-existing user record.
 */
function makeUserService(
  storedUser: {
    id: number;
    email: string;
    hashed_password: string;
  } | null = null,
) {
  return {
    findByEmail: jest.fn().mockResolvedValue(storedUser),
    createUser: jest.fn().mockResolvedValue({
      id: 1,
      email: 'new@example.com',
      hashed_password: HASHED,
    }),
  };
}

/** Creates a minimal JwtService stub. */
function makeJwtService() {
  return {
    sign: jest.fn().mockReturnValue('test-token'),
  };
}

describe('AuthService', () => {
  // ─── signup() ────────────────────────────────────────────────────────────────
  describe('signup()', () => {
    it('TC-AU-01: returns an access_token when signing up with a new email', async () => {
      const userService = makeUserService(null); // no existing user
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      const result = await service.signup({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'strongpassword',
      });

      expect(result).toHaveProperty('access_token');
      expect(typeof result.access_token).toBe('string');
    });

    it('TC-AU-02: calls UserService.createUser with provided dto', async () => {
      const userService = makeUserService(null);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      await service.signup({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'password123',
      });

      expect(userService.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'bob@example.com', name: 'Bob' }),
      );
    });

    it('TC-AU-03: throws ConflictException when email is already in use', async () => {
      const existingUser = {
        id: 1,
        email: 'taken@example.com',
        hashed_password: HASHED,
      };
      const userService = makeUserService(existingUser);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      await expect(
        service.signup({
          name: 'Clone',
          email: 'taken@example.com',
          password: 'abc12345',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('TC-AU-04: does not call createUser when email already exists', async () => {
      const existingUser = {
        id: 1,
        email: 'exists@example.com',
        hashed_password: HASHED,
      };
      const userService = makeUserService(existingUser);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      try {
        await service.signup({
          name: 'X',
          email: 'exists@example.com',
          password: 'pass1234',
        });
      } catch {
        // expected
      }

      expect(userService.createUser).not.toHaveBeenCalled();
    });
  });

  // ─── login() ─────────────────────────────────────────────────────────────────
  describe('login()', () => {
    it('TC-AU-05: returns an access_token on valid credentials', async () => {
      // We need a real bcrypt hash to test against.
      const realHash = await bcrypt.hash('correctpassword', 10);
      const storedUser = {
        id: 1,
        email: 'user@example.com',
        hashed_password: realHash,
      };
      const userService = makeUserService(storedUser);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      const result = await service.login({
        email: 'user@example.com',
        password: 'correctpassword',
      });

      expect(result).toHaveProperty('access_token');
    });

    it('TC-AU-06: throws UnauthorizedException when email does not exist', async () => {
      const userService = makeUserService(null);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      await expect(
        service.login({
          email: 'ghost@example.com',
          password: 'doesnotmatter',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('TC-AU-07: throws UnauthorizedException when password is incorrect', async () => {
      const realHash = await bcrypt.hash('actualpassword', 10);
      const storedUser = {
        id: 1,
        email: 'user@example.com',
        hashed_password: realHash,
      };
      const userService = makeUserService(storedUser);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      await expect(
        service.login({ email: 'user@example.com', password: 'wrongpassword' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('TC-AU-08: signed JWT payload contains sub and email', async () => {
      const realHash = await bcrypt.hash('mypassword', 10);
      const storedUser = {
        id: 42,
        email: 'jdoe@example.com',
        hashed_password: realHash,
      };
      const userService = makeUserService(storedUser);
      const jwt = makeJwtService();
      const service = new AuthService(userService as any, jwt as any);

      await service.login({
        email: 'jdoe@example.com',
        password: 'mypassword',
      });

      expect(jwt.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 42, email: 'jdoe@example.com' }),
      );
    });
  });
});
