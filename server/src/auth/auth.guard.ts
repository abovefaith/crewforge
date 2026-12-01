import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthenticatedRequest, IS_PUBLIC, MIN_ROLE } from './auth.decorators.js';
import { authUserSelect, hasRole, TokenPayload } from './auth.types.js';

/**
 * Global guard: every route needs `Authorization: Bearer <token>` unless marked @Public().
 *
 * The user is loaded on each request, so deleting a user or changing their role takes effect
 * immediately, and a token whose version no longer matches (password changed, signed out
 * everywhere) is rejected.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Sign in required.');
    }

    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Your session is invalid or has expired.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: Number(payload.sub) },
      select: { ...authUserSelect, tokenVersion: true },
    });
    if (!user || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedException('Your session is invalid or has expired.');
    }
    const { tokenVersion: _version, ...authUser } = user;

    const minRole = this.reflector.getAllAndOverride<Role | undefined>(MIN_ROLE, targets);
    if (minRole && !hasRole(authUser, minRole)) {
      throw new ForbiddenException(`This action requires the ${minRole} role.`);
    }

    request.user = authUser;
    return true;
  }
}
