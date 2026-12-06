import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';

/**
 * Applies the API's CORS origins to every socket.io gateway.
 *
 * Gateways used to read `process.env.CORS_ORIGIN` in their decorator, which is
 * evaluated when the file is imported — before ConfigModule has loaded `.env`,
 * so locally the gateways silently fell back to a hard-coded origin. Configuring
 * CORS here, from the validated configuration, keeps HTTP and WebSocket in step.
 */
export class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origins: string[],
  ) {
    super(app);
  }

  createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins, credentials: true },
    });
  }
}
