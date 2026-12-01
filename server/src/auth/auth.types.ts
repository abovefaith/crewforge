import { Role } from '../generated/prisma/enums.js';

/** The signed-in user, as attached to the request and returned by the API. */
export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

/** Columns safe to expose. Never includes passwordHash or tokenVersion. */
export const authUserSelect = { id: true, email: true, name: true, role: true } as const;

/** Each role can do everything the roles before it can. */
const ROLE_RANK: Record<Role, number> = { VIEWER: 0, EDITOR: 1, ADMIN: 2 };

export const hasRole = (user: AuthUser, minimum: Role): boolean =>
  ROLE_RANK[user.role] >= ROLE_RANK[minimum];

/** Claims in an access token: the user id and the user's token version at sign-in. */
export interface TokenPayload {
  sub: string;
  ver: number;
}

export interface TokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** Seconds until the token expires. */
  expiresIn: number;
  user: AuthUser;
}
