import dataSource from './data-source';

/**
 * Applies pending migrations and exits. Run by the deploy workflow from the
 * same image it is about to deploy, before deploying it:
 *
 *   docker run --rm -e DATABASE_URL=… <image> node dist/database/migrate.js
 *
 * Not part of the container's start command: a replica that migrates on boot
 * turns a failed migration into a crash loop that hides its cause, and makes
 * every cold start (the API scales to zero) pay for the check.
 */
async function migrate() {
  await dataSource.initialize();
  try {
    const applied = await dataSource.runMigrations({ transaction: 'each' });
    if (applied.length === 0) {
      console.log('No pending migrations.');
    }
    for (const migration of applied) {
      console.log(`Applied ${migration.name}`);
    }
  } finally {
    await dataSource.destroy();
  }
}

migrate().catch((error: unknown) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
