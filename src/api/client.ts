import { correlate, progressStarted } from './navigationTiming';
// ─── Centralized HTTP Client ────────────────────────────────────────────────
// Single source of truth for all backend API communication.
// Handles: base URL, cookies, CSRF header attachment, single-flight 401 token
// refresh retry, JSON, timeouts, and error normalization.
// ─────────────────────────────────────────────────────────────────────────────

import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';
import type { ApiErrorResponse } from '../types/api';

// ─── Configuration ───────────────────────────────────────────────────────────

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const DEFAULT_TIMEOUT = 15_000; // 15 seconds
const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/reset-password', '/auth/reset-password-request'];

function readCsrfCookie(): string {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const pairs = document.cookie.split(';');
  for (const part of pairs) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name === '__Host-kando_csrf' || name === 'kando_csrf') {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return '';
}

let pendingCsrfFetch: Promise<string> | null = null;
async function ensureCsrfToken(): Promise<string> {
  const existing = readCsrfCookie();
  if (existing) return existing;
  if (typeof window === 'undefined') return '';
  if (!pendingCsrfFetch) {
    pendingCsrfFetch = instance
      .get<{ csrfToken?: string }>('/auth/csrf')
      .then((res) => res.data?.csrfToken || readCsrfCookie())
      .catch(() => '')
      .finally(() => {
        pendingCsrfFetch = null;
      });
  }
  return pendingCsrfFetch;
}

// ─── Error Types ─────────────────────────────────────────────────────────────

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: unknown;
  public readonly retryAfterSeconds?: number;

  constructor(status: number, message: string, code: string, details?: unknown, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function parseRetryAfterSeconds(error: AxiosError<ApiErrorResponse>): number | undefined {
  const rawHeader = error.response?.headers?.['retry-after'];
  if (rawHeader !== undefined && rawHeader !== null) {
    const parsed = Number.parseInt(String(rawHeader), 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const detailVal = (error.response?.data?.error?.details as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds;
  if (typeof detailVal === 'number' && Number.isFinite(detailVal) && detailVal > 0) {
    return Math.ceil(detailVal);
  }
  const msg = error.response?.data?.error?.message || '';
  const match = msg.match(/\b(\d+)\s+seconds?\b/i);
  if (match) {
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

/**
 * Normalizes any AxiosError or network failure into a structured ApiRequestError.
 */
export function handleApiError(error: AxiosError<ApiErrorResponse> | Error): ApiRequestError {
  if (axios.isAxiosError(error) && error.response) {
    const { status, data } = error.response;
    const serverError = data?.error;

    if (status === 401) {
      return new ApiRequestError(
        401,
        serverError?.message || 'Authentication required',
        serverError?.code || 'AUTH_REQUIRED',
        serverError?.details,
      );
    }

    if (status === 429) {
      return new ApiRequestError(
        429,
        serverError?.message || 'Too many requests — please wait',
        serverError?.code || 'RATE_LIMITED',
        serverError?.details,
        parseRetryAfterSeconds(error),
      );
    }

    if (status === 400) {
      return new ApiRequestError(
        400,
        serverError?.message || 'Invalid request',
        serverError?.code || 'VALIDATION_ERROR',
        serverError?.details,
      );
    }

    if (status === 404) {
      return new ApiRequestError(
        404,
        serverError?.message || 'Resource not found',
        serverError?.code || 'NOT_FOUND',
        serverError?.details,
      );
    }

    if (status === 403) {
      return new ApiRequestError(
        403,
        serverError?.message || 'Access denied',
        serverError?.code || 'FORBIDDEN',
        serverError?.details,
      );
    }

    return new ApiRequestError(
      status,
      serverError?.message || 'An unexpected error occurred',
      serverError?.code || 'SERVER_ERROR',
      serverError?.details,
    );
  }

  return new ApiRequestError(
    0,
    error.message || 'Network error — please check your connection',
    'NETWORK_ERROR',
  );
}

// ─── Client Instance ─────────────────────────────────────────────────────────

const instance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_TIMEOUT,
  withCredentials: true, // Send HttpOnly cookies (first-party via Vercel /api rewrite)
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let pendingRefresh: Promise<boolean> | null = null;

async function refreshSessionSingleFlight(): Promise<boolean> {
  if (!pendingRefresh) {
    pendingRefresh = (async () => {
      try {
        const csrfToken = await ensureCsrfToken();
        await instance.post(
          '/auth/refresh',
          {},
          {
            headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : undefined,
            // Mark so response interceptor does not recurse into /auth/refresh
            _retry: true,
          } as AxiosRequestConfig,
        );
        return true;
      } catch {
        return false;
      } finally {
        pendingRefresh = null;
      }
    })();
  }
  return pendingRefresh;
}

// ─── Request Interceptor ─────────────────────────────────────────────────────

instance.interceptors.request.use(async (config) => {
  progressStarted(config.url);
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && config.headers) {
      config.headers['X-Timezone'] = tz;
    }
  } catch {
    // Ignore environments where Intl is unavailable
  }

  const method = String(config.method || 'get').toLowerCase();
  if (MUTATING_METHODS.has(method) && config.headers && !config.headers['X-CSRF-Token']) {
    const token = config.url === '/auth/csrf' ? readCsrfCookie() : await ensureCsrfToken();
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

// ─── Response Interceptor ────────────────────────────────────────────────────

instance.interceptors.response.use(
  (response) => {
    correlate(response.config?.url || '', response.headers?.['x-request-id']);
    return response;
  },
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalConfig = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const reqUrl = String(originalConfig?.url || '');
    const shouldSkipRefresh = SKIP_REFRESH_PATHS.some((p) => reqUrl.includes(p));

    if (status === 401 && originalConfig && !originalConfig._retry && !shouldSkipRefresh) {
      originalConfig._retry = true;
      const refreshed = await refreshSessionSingleFlight();
      if (refreshed) {
        return instance.request(originalConfig);
      }
    }

    throw handleApiError(error);
  },
);

// ─── Public API ──────────────────────────────────────────────────────────────

export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  try {
    const response = await instance.get<T>(url, config);
    return response.data;
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw handleApiError(error as any);
  }
}

export async function post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  try {
    const response = await instance.post<T>(url, data, config);
    return response.data;
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw handleApiError(error as any);
  }
}

export async function put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  try {
    const response = await instance.put<T>(url, data, config);
    return response.data;
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw handleApiError(error as any);
  }
}

export async function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  try {
    const response = await instance.delete<T>(url, config);
    return response.data;
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw handleApiError(error as any);
  }
}

export async function upload<T>(url: string, formData: FormData, config?: AxiosRequestConfig): Promise<T> {
  try {
    const response = await instance.post<T>(url, formData, {
      ...config,
      headers: {
        ...config?.headers,
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30_000,
    });
    return response.data;
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    throw handleApiError(error as any);
  }
}

export { instance as apiInstance };
