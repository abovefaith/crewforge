import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { loadAuthConfig } from './auth.config.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => {
        const config = loadAuthConfig();
        return {
          secret: config.jwtSecret,
          signOptions: { algorithm: 'HS256', expiresIn: config.tokenTtlSeconds },
          verifyOptions: { algorithms: ['HS256'] },
        };
      },
    }),
    // Only applied where ThrottlerGuard is used, i.e. the sign-in route.
    ThrottlerModule.forRootAsync({
      useFactory: () => [{ ttl: 60_000, limit: loadAuthConfig().loginRateLimit }],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [AuthService],
})
export class AuthModule {}
