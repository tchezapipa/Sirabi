import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config';
import { hashForAudit, logAudit } from './audit';
import { UpstreamHttpError, UpstreamUnavailableError } from './upstream';
import { publicLimiter } from './rateLimits';
import publicRouter from './routes/public';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  if (config.trustProxy !== false) {
    app.set('trust proxy', config.trustProxy);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, false);
        return callback(null, config.corsOrigins.includes(origin));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'],
      exposedHeaders: ['RateLimit', 'RateLimit-Policy', 'Retry-After', 'X-Request-Id'],
      maxAge: 600,
      optionsSuccessStatus: 204,
    }),
  );

  app.use((req, res, next) => {
    req.requestId = crypto.randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    const origin = req.headers.origin;
    if (origin && !config.corsOrigins.includes(origin)) {
      return res.status(403).json({ success: false, error: 'Origem não autorizada.' });
    }
    return next();
  });

  app.use(express.json({ limit: '32kb' }));

  // Registo de acesso sem dados pessoais nem referências em texto simples.
  app.use((req, res, next) => {
    const startedAt = Date.now();
    res.on('finish', () => {
      const safePath = req.path
        .replace(/\/tracking\/[^/]+$/i, '/tracking/[reference]')
        .replace(/\/pre-registrations$/i, '/pre-registrations');
      const ip = String(req.ip || '').replace(/^::ffff:/, '');
      logAudit('HTTP_REQUEST', {
        method: req.method,
        path: safePath,
        status: res.statusCode,
        duration_ms: Date.now() - startedAt,
        ip_hash: hashForAudit(ip),
        request_id: req.requestId,
      });
    });
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'sirabi-public-gateway',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/public', publicLimiter, publicRouter);

  // Nenhuma rota privada é exposta por este gateway.
  app.use((_req, res) => {
    res.status(404).json({ success: false, error: 'Recurso não encontrado.' });
  });

  // Tratamento central de erros: nunca expõe stack traces nem segredos.
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);

    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, error: 'Pedido JSON inválido.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ success: false, error: 'Pedido demasiado grande.' });
    }

    if (err instanceof UpstreamUnavailableError) {
      logAudit('PUBLIC_API_UNAVAILABLE', { path: req.path, request_id: req.requestId });
      return res
        .status(503)
        .set('Retry-After', '60')
        .json({
          success: false,
          error: 'Serviço temporariamente indisponível. Tente novamente dentro de alguns minutos. Nenhum dado foi perdido.',
        });
    }

    if (err instanceof UpstreamHttpError) {
      const payload = err.payload || {};
      const upstreamMessage = typeof payload.error === 'string' ? payload.error : '';
      const authMisconfig = err.status === 401 && /chave de integra|autentica/i.test(upstreamMessage);
      const status = authMisconfig ? 503 : err.status >= 400 && err.status < 500 ? err.status : 503;
      const message =
        authMisconfig || status === 503
          ? 'Serviço temporariamente indisponível. Tente novamente mais tarde.'
          : upstreamMessage || 'Não foi possível concluir o pedido.';
      if (status === 503) {
        logAudit('PUBLIC_API_UNAVAILABLE', {
          path: req.path,
          upstream_status: err.status,
          request_id: req.requestId,
        });
      }
      return res.status(status).json({ success: false, error: message });
    }

    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        service: 'sirabi-public-gateway',
        level: 'error',
        message: err?.message || 'Erro desconhecido',
        path: req.path,
        request_id: req.requestId,
      }),
    );
    return res.status(500).json({ success: false, error: 'Erro interno. Tente novamente mais tarde.' });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  const server = app.listen(config.port, config.host, () => {
    logAudit('GATEWAY_STARTED', {
      host: config.host,
      port: config.port,
      env: config.env,
      private_api: config.privateApiUrl,
      cors_origins: config.corsOrigins,
      turnstile_enabled: Boolean(config.turnstileSecretKey),
    });
  });

  const shutdown = (signal: string) => {
    logAudit('GATEWAY_STOPPING', { signal });
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
