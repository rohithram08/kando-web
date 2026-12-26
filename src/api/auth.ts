// ─── Auth API ────────────────────────────────────────────────────────────────

import { get, post } from './client';
import type {
  RegisterRequest,
  RegisterResponse,
  LoginRequest,
  LoginResponse,
  AuthMeResponse,
  ResetPasswordRequestPayload,
  ResetPasswordRequestResponse,
  ResetPasswordPayload,
} from '../types/api';

/**
 * Register a new user account.
 * Backend sets httpOnly session cookie on success.
 */
export function register(data: RegisterRequest): Promise<RegisterResponse> {
  return post<RegisterResponse>('/auth/register', data);
}

/**
 * Log in with email and password.
 * Backend sets httpOnly session cookie on success.
 */
export function login(data: LoginRequest): Promise<LoginResponse> {
  return post<LoginResponse>('/auth/login', data);
}

/**
 * Log out and clear session cookie.
 */
export function logout(): Promise<{ message: string }> {
  return post<{ message: string }>('/auth/logout');
}

/**
 * Revoke all active sessions/refresh token families for the authenticated account.
 */
export function logoutAll(): Promise<{ message: string }> {
  return post<{ message: string }>('/auth/logout-all');
}

/**
 * Get the currently authenticated user.
 * Uses the httpOnly cookie sent automatically.
 * Returns 401 if not authenticated.
 */
export function getMe(): Promise<AuthMeResponse> {
  return get<AuthMeResponse>('/auth/me');
}

/**
 * Initiate Google OAuth flow.
 * Returns the URL to redirect the user to.
 */
export function getGoogleOAuthUrl(registration = false): string {
  const intent = registration ? 'adult=1' : 'intent=login';
  const baseUrl = import.meta.env.VITE_API_URL || '/api';
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${baseUrl}/auth/google?${intent}&origin=${encodeURIComponent(window.location.origin)}`;
  }
  return `${baseUrl}/auth/google?${intent}`;
}

/**
 * Request a password reset email.
 */
export function requestPasswordReset(data: ResetPasswordRequestPayload): Promise<ResetPasswordRequestResponse> {
  return post<ResetPasswordRequestResponse>('/auth/reset-password-request', data);
}

/**
 * Reset password using a token.
 */
export function resetPassword(data: ResetPasswordPayload): Promise<{ message: string }> {
  return post<{ message: string }>('/auth/reset-password', data);
}
