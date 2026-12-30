import { Router } from 'express';
import { AuthController } from '../controllers/AuthController.js';
import { requireAuth } from '../middlewares/requireAuth.js';

export function createAuthRouter(controller: AuthController): Router {
  const router = Router();
  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.post('/dev-login', controller.devLogin);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);
  router.post('/forgot-password', controller.forgotPassword);
  router.post('/reset-password', controller.resetPassword);
  router.get('/google/url', controller.getGoogleAuthUrl);
  router.post('/google/exchange', controller.exchangeGoogleToken);
  router.get('/oauth/providers', controller.oauthProviders);
  router.get('/oauth/google', controller.googleOAuthStart);
  router.get('/oauth/google/callback', controller.googleOAuthCallback);
  return router;
}
