import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

import type { EnvironmentVariables } from 'src/config/env.validation';

/**
 * The schema is owned by migrations (src/database/migrations), in every
 * environment. `synchronize` is off everywhere: it used to be on outside
 * production, which let a local `start:dev` alter whatever database DATABASE_URL
 * pointed at — and locally that was the production database.
 *
 * TLS is taken from the connection string. For Neon use `?sslmode=verify-full`,
 * which verifies the certificate; the previous `rejectUnauthorized: false`
 * encrypted the connection without checking who was on the other end.
 */
export const createTypeOrmOptions = (
  config: ConfigService<EnvironmentVariables, true>,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.get('DATABASE_URL', { infer: true }),
  autoLoadEntities: true,
  synchronize: false,
  migrationsRun: false,
});
