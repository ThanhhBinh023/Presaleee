import express, { Request, Response } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { env } from './infrastructure/config/env.js';
import { container } from './container.js';
import { createApiRouter } from './presentation/routes/index.js';
import { createDocsRouter } from './presentation/routes/docsRoutes.js';
import { errorHandler } from './presentation/middlewares/errorHandler.js';

if (!env.databaseUrl) {
  throw new Error('DATABASE_URL is required to start the backend.');
}
if (!env.jwtAccessSecret || Buffer.byteLength(env.jwtAccessSecret, 'utf8') < 32) {
  throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 bytes.');
}

const app = express();
app.set('trust proxy', 1);

app.use(cors({ origin: env.frontendUrl, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// System healthcheck endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'presaleee-backend',
    architecture: 'clean-architecture',
    timestamp: new Date().toISOString()
  });
});

// Swagger UI and the generated spec. Kept out of production so the API surface
// is not published by the service itself.
if (env.nodeEnv !== 'production') {
  app.use('/docs', createDocsRouter());
}

// Presentation API routes
app.use(
  '/api/v1',
  createApiRouter(
    container.ragController,
    container.proposalController,
    container.leadIntakeController,
    container.authController,
    container.dashboardController,
    container.knowledgeController,
    container.meetingController,
    container.portalController,
    container.portalRepository,
    container.clientController,
    container.rateCardController,
    container.userController,
    container.auditController,
    container.settingsController
  )
);

// Serve built frontend bundle when available (all-in-one cloud deployment)
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(path.join(frontendDistPath, 'index.html'))) {
  app.use(express.static(frontendDistPath));
  app.get('*', (req: Request, res: Response, next) => {
    if (req.path.startsWith('/api/') || req.path === '/health' || req.path.startsWith('/docs')) {
      return next();
    }
    return res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

// Centralized error handling middleware
app.use(errorHandler);

const server = app.listen(env.port, () => {
  console.log(`🚀 Presaleee Backend is running on port ${env.port}`);
  console.log(`🔐 Auth Endpoints available at: http://localhost:${env.port}/api/v1/auth`);
  console.log(`📊 Dashboard Endpoints at: http://localhost:${env.port}/api/v1/dashboard`);
  console.log(`📡 RAG Endpoints available at: http://localhost:${env.port}/api/v1/rag`);
  console.log(`📋 Proposal Endpoints available at: http://localhost:${env.port}/api/v1/proposals`);
  console.log(`🤝 Discovery Meeting Endpoints at: http://localhost:${env.port}/api/v1/meetings`);
});

export { app, server };
