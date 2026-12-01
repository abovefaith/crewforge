import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '../generated/prisma/enums.js';
import type { AuthUser } from './auth.types.js';

export const IS_PUBLIC = 'auth:isPublic';
export const MIN_ROLE = 'auth:minRole';

/** Opens a route to anonymous callers. Every other route requires a valid token. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Requires at least this role (VIEWER < EDITOR < ADMIN). Without it, any signed-in user passes. */
export const MinRole = (role: Role) => SetMetadata(MIN_ROLE, role);

export type AuthenticatedRequest = Request & { user: AuthUser };

/** Injects the signed-in user into a handler parameter. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
