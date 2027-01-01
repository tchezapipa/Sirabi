import { config } from './config';

export class UpstreamHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: any,
    message = `API privada respondeu ${status}`,
  ) {
    super(message);
    this.name = 'UpstreamHttpError';
  }
}

export class UpstreamUnavailableError extends Error {
  constructor(message = 'API privada indisponível') {
    super(message);
    this.name = 'UpstreamUnavailableError';
  }
}

export interface UpstreamCall {
  method: 'GET' | 'POST';
  path: string;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * Comunicação servidor-servidor com a API privada existente.
 * A chave de integração nunca é devolvida ao cliente nem incluída em erros.
 */
export async function callPrivateApi<T = any>(call: UpstreamCall): Promise<{ status: number; data: T }> {
  const url = new URL(`${config.privateApiUrl}${call.path}`);
  if (call.query) {
    for (const [key, value] of Object.entries(call.query)) {
      if (value !== undefined && value !== null && String(value) !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Integration-Key': config.integrationKey,
    ...(call.headers || {}),
  };
  let body: string | undefined;
  if (call.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(call.body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.privateApiTimeoutMs);

  try {
    let res: Response;
    try {
      res = await fetch(url, { method: call.method, headers, body, signal: controller.signal });
    } catch (err: any) {
      throw new UpstreamUnavailableError(err?.name === 'AbortError' ? 'API privada excedeu o tempo limite' : 'Falha de ligação à API privada');
    }

    const text = await res.text();
    let data: any = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    if (!res.ok) {
      throw new UpstreamHttpError(res.status, data);
    }
    return { status: res.status, data: data as T };
  } finally {
    clearTimeout(timer);
  }
}
