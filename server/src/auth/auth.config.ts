export interface AuthConfig {
  jwtSecret: string;
  /** How long an access token stays valid. */
  tokenTtlSeconds: number;
  /** Sign-in attempts allowed per client IP per minute. */
  loginRateLimit: number;
}

function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive whole number, got "${raw}".`);
  }
  return value;
}

/** Reads and validates auth settings from the environment. Fails fast on a weak secret. */
export function loadAuthConfig(): AuthConfig {
  const jwtSecret = process.env['JWT_SECRET'] ?? '';
  if (jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET must be set to a random string of at least 32 characters. Generate one with:\n' +
        `  node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`,
    );
  }
  return {
    jwtSecret,
    tokenTtlSeconds: positiveInt('JWT_TTL_SECONDS', 8 * 60 * 60),
    loginRateLimit: positiveInt('LOGIN_RATE_LIMIT', 10),
  };
}
