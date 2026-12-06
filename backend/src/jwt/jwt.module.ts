import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { StringValue } from 'ms';

import type { EnvironmentVariables } from 'src/config/env.validation';

/**
 * The default JwtService signs and verifies ACCESS tokens only — the REST
 * guard, the socket handshakes and BoardRoleGuard all rely on that. Refresh
 * tokens are signed with a separate secret in AuthService, so a refresh token
 * is never accepted where an access token is expected.
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: {
          expiresIn: config.get('JWT_ACCESS_EXPIRY', {
            infer: true,
          }) as StringValue,
        },
      }),
    }),
  ],
  exports: [JwtModule],
})
export class JwtGlobalModule {}
