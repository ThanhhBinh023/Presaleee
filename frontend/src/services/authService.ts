import { apiRequest } from './apiClient';
import type {
  ForgotPasswordData,
  MessageData,
  RegisterData,
  SessionData
} from '../types/auth';

const AUTH_PREFIX = '/api/v1/auth';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  organizationName: string;
  organizationDomain?: string;
}

export const authService = {
  register: (input: RegisterInput) =>
    apiRequest<RegisterData>(`${AUTH_PREFIX}/register`, { method: 'POST', body: input }),

  login: (input: LoginInput) =>
    apiRequest<SessionData>(`${AUTH_PREFIX}/login`, { method: 'POST', body: input }),

  refresh: () => apiRequest<SessionData>(`${AUTH_PREFIX}/refresh`, { method: 'POST' }),

  logout: () => apiRequest<MessageData>(`${AUTH_PREFIX}/logout`, { method: 'POST' }),

  me: () => apiRequest<SessionData>(`${AUTH_PREFIX}/me`),

  forgotPassword: (email: string) =>
    apiRequest<ForgotPasswordData>(`${AUTH_PREFIX}/forgot-password`, { method: 'POST', body: { email } }),

  resetPassword: (token: string, password: string) =>
    apiRequest<MessageData>(`${AUTH_PREFIX}/reset-password`, { method: 'POST', body: { token, password } }),

  oauthProviders: () => apiRequest<{ google: boolean }>(`${AUTH_PREFIX}/oauth/providers`),

  getGoogleOAuthUrl: () =>
    `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '')}${AUTH_PREFIX}/oauth/google`
};