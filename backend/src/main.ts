import { NestFactory, Reflector } from '@nestjs/core';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module';
import { CorsIoAdapter } from './common/adapters/cors-io.adapter';
import { parseCorsOrigins } from './config/cors';
import type { EnvironmentVariables } from './config/env.validation';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService<EnvironmentVariables, true>);

  // Already validated by ConfigModule (config/env.validation.ts).
  const corsOrigins = parseCorsOrigins(
    config.get('CORS_ORIGIN', { infer: true }),
  );

  app.use(cookieParser());

  // The SPA and the API are different origins (kanbify.gospaleks.rs and
  // kanbify-api.gospaleks.rs), so CORS applies. They are the same *site*,
  // which is what lets the SameSite=Strict refresh cookie travel — see
  // docs/adr/0001-one-registrable-domain.md.
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useWebSocketAdapter(new CorsIoAdapter(app, corsOrigins));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  // Container Apps sends SIGTERM when it scales a replica away.
  app.enableShutdownHooks();

  await app.listen(config.get('PORT', { infer: true }));
}
void bootstrap();
