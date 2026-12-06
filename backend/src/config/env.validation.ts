import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

import { parseCorsOrigins } from './cors';

/**
 * The whole runtime environment, validated once at startup.
 *
 * The process refuses to boot on an invalid environment rather than running
 * degraded: a missing JWT secret would otherwise surface only at the first
 * sign-in, and a missing Cloudinary key at the first avatar upload. On Azure
 * Container Apps a revision that never opens its port never becomes ready, so
 * the deploy workflow fails loudly instead of going green.
 *
 * Error messages name variables, never values.
 */
export const NODE_ENVIRONMENTS = ['development', 'production', 'test'] as const;
export type NodeEnvironment = (typeof NODE_ENVIRONMENTS)[number];

// `ms`-style durations as used by @nestjs/jwt: 900, 15m, 7d, 12h.
const DURATION = /^\d+(ms|s|m|h|d|w|y)?$/;

export class EnvironmentVariables {
  @IsIn(NODE_ENVIRONMENTS)
  NODE_ENV: NodeEnvironment = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  /** PostgreSQL connection string. On Neon, end it with `?sslmode=verify-full`. */
  @IsString()
  @IsNotEmpty()
  DATABASE_URL: string;

  /** Comma-separated list of exact origins allowed to call the API with credentials. */
  @IsString()
  @IsNotEmpty()
  CORS_ORIGIN: string;

  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET: string;

  /** Must differ from JWT_ACCESS_SECRET, so a refresh token is never accepted as an access token. */
  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET: string;

  @Matches(DURATION)
  JWT_ACCESS_EXPIRY: string = '15m';

  @Matches(DURATION)
  JWT_REFRESH_EXPIRY: string = '7d';

  @IsString()
  @IsNotEmpty()
  CLOUDINARY_CLOUD_NAME: string;

  @IsString()
  @IsNotEmpty()
  CLOUDINARY_API_KEY: string;

  @IsString()
  @IsNotEmpty()
  CLOUDINARY_API_SECRET: string;

  /**
   * Baked into the image at build time (backend/Dockerfile). Never set it on
   * the host: it would override the baked value and every image would report
   * the same version.
   */
  @IsOptional()
  @IsString()
  APP_VERSION?: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
    exposeDefaultValues: true,
  });

  const problems = validateSync(env, { skipMissingProperties: false }).map(
    (error) =>
      `${error.property}: ${Object.keys(error.constraints ?? {}).join(', ')}`,
  );

  if (
    env.JWT_ACCESS_SECRET &&
    env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET
  ) {
    problems.push('JWT_REFRESH_SECRET: must differ from JWT_ACCESS_SECRET');
  }

  if (env.CORS_ORIGIN) {
    try {
      parseCorsOrigins(env.CORS_ORIGIN, env.NODE_ENV === 'production');
    } catch (error) {
      problems.push(`CORS_ORIGIN: ${(error as Error).message}`);
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `Invalid environment, refusing to start:\n  ${problems.join('\n  ')}`,
    );
  }

  return env;
}
