import { Controller, Get, Header } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { EnvironmentVariables } from './config/env.validation';
import { Auth } from './auth/decorators/auth.decorator';
import { AuthType } from './auth/enums/auth-type.enum';

/**
 * Liveness, and which release is running.
 *
 * Deliberately touches no dependency. Neon's free compute suspends after five
 * idle minutes and has a monthly allowance; anything that polls a database
 * check keeps it awake and spends that allowance on nothing. It also means a
 * database outage cannot make the platform restart a process that restarting
 * would not fix.
 *
 * `version` is baked into the image (backend/Dockerfile), and the deploy
 * workflow waits for it to report the version it just deployed — so a green
 * deploy proves the new image is serving, not merely that something answered.
 * `no-cache` keeps a cache from answering for it.
 */
@Controller('health')
export class HealthController {
  private readonly version: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.version = config.get('APP_VERSION', { infer: true }) ?? 'dev';
  }

  @Get()
  @Auth(AuthType.None)
  @Header('Cache-Control', 'no-cache')
  getHealth() {
    return {
      status: 'ok',
      version: this.version,
      timestamp: new Date().toISOString(),
    };
  }
}
