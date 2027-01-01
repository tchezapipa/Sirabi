import type {
  Center,
  FormTokenResponse,
  NewsItem,
  PreRegistrationPayload,
  PreRegistrationResult,
  Province,
  PublicConfig,
  Statistics,
  TrackingGetResult,
  TrackingVerifyResult,
} from './types';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/public').replace(/\/+$/, '');

export interface ApiFieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  fields?: ApiFieldError[];

  constructor(status: number, message: string, fields?: ApiFieldError[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);

  const headers: Record<string, string> = { Accept: 'application/json', ...(options.headers || {}) };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body,
      signal: controller.signal,
    });
  } catch (err: unknown) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    throw new ApiError(
      0,
      aborted
        ? 'O serviço demorou demasiado a responder. Tente novamente.'
        : 'Não foi possível contactar o serviço. Verifique a ligação à Internet e tente novamente.',
    );
  } finally {
    window.clearTimeout(timeout);
  }

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    let message = data?.error;
    if (!message) {
      if (response.status === 429) message = 'Demasiados pedidos. Aguarde alguns minutos e tente novamente.';
      else if (response.status === 403) message = 'Origem não autorizada.';
      else if (response.status === 503) message = 'Serviço temporariamente indisponível. Tente novamente dentro de alguns minutos.';
      else message = 'Não foi possível concluir o pedido. Tente novamente.';
    }
    throw new ApiError(response.status, message, Array.isArray(data?.fields) ? data.fields : undefined);
  }

  return data as T;
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Ocorreu um erro inesperado. Tente novamente.';
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `idem-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function getPublicConfig(): Promise<PublicConfig> {
  return request<PublicConfig>('/config');
}

export function getFormToken(): Promise<FormTokenResponse> {
  return request<FormTokenResponse>('/form-token', { timeoutMs: 10000 });
}

export async function getProvinces(): Promise<Province[]> {
  const data = await request<{ success: boolean; provinces: Province[] }>('/provinces');
  return Array.isArray(data.provinces) ? data.provinces : [];
}

export async function getCenters(provinceId?: string): Promise<Center[]> {
  const query = provinceId ? `?province_id=${encodeURIComponent(provinceId)}` : '';
  const data = await request<{ success: boolean; centers: Center[] }>(`/centers${query}`);
  return Array.isArray(data.centers) ? data.centers : [];
}

export async function getNews(limit = 10): Promise<NewsItem[]> {
  const data = await request<{ success: boolean; news: NewsItem[] }>(`/news?limit=${encodeURIComponent(String(limit))}`);
  return Array.isArray(data.news) ? data.news : [];
}

export function getStatistics(): Promise<Statistics> {
  return request<{ success: boolean; statistics: Statistics }>('/statistics').then((d) => d.statistics);
}

export function submitPreRegistration(payload: PreRegistrationPayload, idempotencyKey: string): Promise<PreRegistrationResult> {
  return request<PreRegistrationResult>('/pre-registrations', {
    method: 'POST',
    body: payload,
    headers: { 'X-Idempotency-Key': idempotencyKey },
    timeoutMs: 20000,
  });
}

export function verifyTracking(reference: string, phoneContact: string): Promise<TrackingVerifyResult> {
  return request<TrackingVerifyResult>('/tracking/verify', {
    method: 'POST',
    body: { reference, phone_contact: phoneContact },
    timeoutMs: 15000,
  });
}

export function getTracking(reference: string, token: string): Promise<TrackingGetResult> {
  return request<TrackingGetResult>(`/tracking/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${token}` },
    timeoutMs: 15000,
  });
}
