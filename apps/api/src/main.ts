
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, urlencoded, type ErrorRequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { LocalRateLimiter } from './security/local-rate-limiter';
import { AppModule, ObserveInstrument } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
    bodyParser: false,
  });

  const corsOrigins = (process.env.API_CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
  });

  const server = app.getHttpAdapter().getInstance();
  const logger = new Logger('HttpRequest');
  const rateWindowMs = Number(process.env.API_RATE_LIMIT_WINDOW_MS ?? 60_000);
  const limiter = new LocalRateLimiter(rateWindowMs);
  server.disable('x-powered-by');
  server.use((request: { method: string; path: string; ip?: string; headers: Record<string, string | undefined> }, response: { setHeader: (name: string, value: string) => void; status: (code: number) => { json: (body: unknown) => void }; on: (event: string, listener: () => void) => void }, next: () => void) => {
    const started = Date.now();
    const suppliedId = request.headers['x-request-id'];
    const requestId = suppliedId && /^[a-zA-Z0-9._-]{1,80}$/.test(suppliedId) ? suppliedId : randomUUID();
    response.setHeader('X-Request-Id', requestId);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    response.on('finish', () => {
      const workspaceId = request.path.match(/^\/workspaces\/([^/]+)/)?.[1];
      const route = request.path.replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id');
      logger.log(JSON.stringify({ timestamp: new Date().toISOString(), event: 'http_request', requestId, method: request.method, route, ...(workspaceId ? { workspaceId } : {}), status: (response as unknown as { statusCode: number }).statusCode, durationMs: Date.now() - started }));
    });
    const authPath = request.path === '/auth/login' || request.path === '/auth/register';
    const ingestionPath = request.path.includes('/ingest/');
    const uploadPath = request.path.endsWith('/attachments');
    const retryPath = request.path.endsWith('/processing/retry');
    const protectedRoute = request.method === 'POST' && (authPath || ingestionPath || uploadPath || retryPath);
    if (protectedRoute) {
      const now = Date.now();
      const bucketName = authPath ? request.path.slice('/auth/'.length) : ingestionPath ? 'ingest' : uploadPath ? 'upload' : 'processing-retry';
      const key = `${request.ip ?? 'unknown'}:${bucketName}`;
      const maximum = request.path === '/auth/login' ? Number(process.env.AUTH_RATE_LIMIT_MAX ?? 10)
        : request.path === '/auth/register' ? Number(process.env.REGISTER_RATE_LIMIT_MAX ?? 5)
          : request.path.includes('/ingest/') ? Number(process.env.INGEST_RATE_LIMIT_MAX ?? 30)
            : request.path.endsWith('/attachments') ? Number(process.env.UPLOAD_RATE_LIMIT_MAX ?? 30)
              : request.path.endsWith('/processing/retry') ? Number(process.env.PROCESSING_RETRY_RATE_LIMIT_MAX ?? 30) : 30;
      if (!limiter.consume(key, maximum, now)) {
        response.setHeader('Retry-After', String(Math.ceil(rateWindowMs / 1000)));
        return response.status(429).json({ statusCode: 429, message: 'Too many requests. Please try again shortly.' });
      }
    }
    next();
  });

  // Bound JSON ingestion requests while leaving multipart attachment limits to Multer.
  const requestBodyLimitBytes = Number(process.env.API_REQUEST_BODY_LIMIT_BYTES ?? 262_144);
  server.use(json({ limit: requestBodyLimitBytes }), urlencoded({ extended: true, limit: requestBodyLimitBytes }));
  const safeBodyParserErrors: ErrorRequestHandler = (error, _request, response, next) => {
    const type = error && typeof error === 'object' && 'type' in error ? error.type : undefined;
    if (type === 'entity.too.large') return response.status(413).json({ statusCode: 413, message: 'Payload too large' });
    if (type === 'entity.parse.failed') return response.status(400).json({ statusCode: 400, message: 'Invalid JSON payload' });
    if (type === 'encoding.unsupported') return response.status(415).json({ statusCode: 415, message: 'Unsupported content encoding' });
    next(error);
  };
  server.use(safeBodyParserErrors);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 4000), '0.0.0.0');
}

void bootstrap();
