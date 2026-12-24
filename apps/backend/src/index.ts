import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { ensureUploadDir } from './utils/fileSecurity.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await ensureUploadDir(env.uploadDir);
  await connectDatabase(env.mongodbUri);

  const app = createApp();
  app.listen(env.port, () => {
    logger.info('AutoApply Pro backend listening', {
      port: env.port,
      nodeEnv: env.nodeEnv,
      dashboardOrigin: env.dashboardOrigin,
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start backend server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
