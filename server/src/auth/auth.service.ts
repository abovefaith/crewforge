import {
  BadRequestException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { loadAuthConfig } from './auth.config.js';
import { AuthUser, authUserSelect, TokenPayload, TokenResponse } from './auth.types.js';
import { getDummyHash, hashPassword, PASSWORD_MIN_LENGTH, verifyPassword } from './password.js';

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthService.name);
  private readonly ttlSeconds = loadAuthConfig().tokenTtlSeconds;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  /** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when there are no users yet. */
  async onApplicationBootstrap(): Promise<void> {
    if ((await this.prisma.user.count()) > 0) return;

    const email = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
    const password = process.env['ADMIN_PASSWORD'];
    if (!email || !password) {
      this.logger.warn(
        'No users exist yet. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create the first admin.',
      );
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      throw new Error(`ADMIN_PASSWORD must be at least ${PASSWORD_MIN_LENGTH} characters.`);
    }

    await this.prisma.user.create({
      data: {
        email,
        name: process.env['ADMIN_NAME']?.trim() || 'Admin',
        passwordHash: await hashPassword(password),
        role: Role.ADMIN,
      },
    });
    this.logger.log(`Created the first admin account: ${email}`);
  }

  async login(email: string, password: string): Promise<TokenResponse> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Always run the hash, even for unknown emails, so timing reveals nothing.
    const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !valid) throw new UnauthorizedException('Invalid email or password.');
    return this.issueToken(user);
  }

  /** Changes the caller's password and revokes every other session. */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<TokenResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    // 400, not 401: the session is fine, only the confirmation is wrong.
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect.');
    }
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
    });
    return this.issueToken(updated);
  }

  /** Invalidates every token issued to this user so far. */
  async logoutEverywhere(userId: number): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  }

  async issueToken(user: AuthUser & { tokenVersion: number }): Promise<TokenResponse> {
    const payload: TokenPayload = { sub: String(user.id), ver: user.tokenVersion };
    const { id, email, name, role } = user;
    return {
      accessToken: await this.jwt.signAsync(payload),
      tokenType: 'Bearer',
      expiresIn: this.ttlSeconds,
      user: { id, email, name, role },
    };
  }

  findUser(id: number): Promise<AuthUser> {
    return this.prisma.user.findUniqueOrThrow({ where: { id }, select: authUserSelect });
  }
}
