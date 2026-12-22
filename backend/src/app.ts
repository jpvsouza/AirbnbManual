import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { authRoutes } from './modules/auth/auth.routes';
import { tenantsRoutes } from './modules/tenants/tenants.routes';
import { propertiesRoutes, publicGuidesRoutes } from './modules/properties/properties.routes';
import { mediaRoutes } from './modules/media/media.routes';
import { superadminRoutes } from './modules/superadmin/superadmin.routes';
import { billingRoutes } from './modules/billing/billing.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Allow same-network mobile PWA testing in dev; tighten in prod
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  // Rate limiting on auth routes
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
      },
    },
  });

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'stayguide-api',
      timestamp: new Date().toISOString(),
    });
  });

  // Modular REST routes
  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/tenants', tenantsRoutes);
  app.use('/api/properties', propertiesRoutes);
  app.use('/api/public', publicGuidesRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/superadmin', superadminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
