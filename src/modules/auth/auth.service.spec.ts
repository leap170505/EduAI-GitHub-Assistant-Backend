import { ConflictException, UnauthorizedException } from '@nestjs/common';

// ── Mock heavy dependencies before any real imports touch them ──────────────

// Mock @prisma/client so UserService can be imported without a generated client
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({})),
}));

// Mock the prisma service module path resolved via baseUrl
jest.mock('prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

// Mock bcryptjs so we control compare() return value without native bindings
jest.mock('bcryptjs', () => ({
  default: {
    hash: jest.fn().mockResolvedValue('hashed-password'),
    compare: jest.fn(),
  },
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn(),
}));

// ── Now it is safe to import the real classes ────────────────────────────────
import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../users/user.service';
import bcrypt from 'bcryptjs';

// ─────────────────────────────────────────────────────────────────────────────

const makeUserServiceMock = (): jest.Mocked<
  Pick<UserService, 'findByEmail' | 'createUser'>
> => ({
  findByEmail: jest.fn(),
  createUser: jest.fn(),
});

const makeJwtServiceMock = (): jest.Mocked<Pick<JwtService, 'sign'>> => ({
  sign: jest.fn().mockReturnValue('signed-token'),
});

describe('AuthService', () => {
  let authService: AuthService;
  let userService: ReturnType<typeof makeUserServiceMock>;
  let jwtService: ReturnType<typeof makeJwtServiceMock>;

  const existingUser = {
    id: 1,
    name: 'Alice',
    email: 'alice@example.com',
    hashed_password: 'hashed-password',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    userService = makeUserServiceMock();
    jwtService = makeJwtServiceMock();
    authService = new AuthService(
      userService as unknown as UserService,
      jwtService as unknown as JwtService,
    );
  });

  // ──────────────────────────────────────────────────────────────
  // signup()
  // ──────────────────────────────────────────────────────────────
  describe('signup()', () => {
    const signupDto = {
      name: 'Bob',
      email: 'bob@example.com',
      password: 'securePass1',
    };

    it('should return an access token on successful signup', async () => {
      userService.findByEmail.mockResolvedValue(null);
      userService.createUser.mockResolvedValue({
        id: 2,
        name: 'Bob',
        email: 'bob@example.com',
        hashed_password: 'hashed',
      } as any);

      const result = await authService.signup(signupDto);

      expect(result).toHaveProperty('access_token', 'signed-token');
      expect(userService.findByEmail).toHaveBeenCalledWith(signupDto.email);
      expect(userService.createUser).toHaveBeenCalledWith(signupDto);
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: 2,
        email: 'bob@example.com',
      });
    });

    it('should throw ConflictException when the email is already registered', async () => {
      userService.findByEmail.mockResolvedValue(existingUser as any);

      await expect(authService.signup(signupDto)).rejects.toThrow(
        ConflictException,
      );
      await expect(authService.signup(signupDto)).rejects.toThrow(
        'Email already in use',
      );
      expect(userService.createUser).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────
  // login()
  // ──────────────────────────────────────────────────────────────
  describe('login()', () => {
    it('should return an access token when credentials are valid', async () => {
      userService.findByEmail.mockResolvedValue(existingUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await authService.login({
        email: 'alice@example.com',
        password: 'password123',
      });

      expect(result).toHaveProperty('access_token', 'signed-token');
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: existingUser.id,
        email: existingUser.email,
      });
    });

    it('should throw UnauthorizedException when user is not found', async () => {
      userService.findByEmail.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'nobody@example.com',
          password: 'anything',
        }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        authService.login({
          email: 'nobody@example.com',
          password: 'anything',
        }),
      ).rejects.toThrow('Invalid credentials');
    });

    it('should throw UnauthorizedException when the password is incorrect', async () => {
      userService.findByEmail.mockResolvedValue(existingUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        authService.login({ email: existingUser.email, password: 'wrongpass' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
