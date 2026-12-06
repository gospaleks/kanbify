import { existsSync } from 'fs';
import { join } from 'path';
import { DataSource } from 'typeorm';

/**
 * The DataSource for migrations: the TypeORM CLI (`npm run migration:*`) and
 * the release's migrate step (src/database/migrate.ts) both use it.
 *
 * It reads DATABASE_URL and nothing else, deliberately — the migrate step runs
 * inside the release image with no other secret present. It works on the
 * compiled output in dist/, so the CLI never needs ts-node or path mapping.
 */
if (!process.env.DATABASE_URL && existsSync('.env')) {
  process.loadEnvFile('.env');
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set');
}

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [join(__dirname, '..', '**', '*.entity.js')],
  migrations: [join(__dirname, 'migrations', '*.js')],
  migrationsTableName: 'migrations',
});
