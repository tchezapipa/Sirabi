const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:3001/api';
const TOKEN_KEY = 'sirabi_token';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  hasFile?: boolean;
}

function authHeaders(token: string | null, hasFile: boolean): Record<string, string> {
  const h: Record<string, string> = {};
  if (hasFile) {
    // FormData envia sem Content-Type fixo; o navegador define boundary automaticamente.
  } else if (token) {
    h.Authorization = `Bearer ${token}`;
  }
  return h;
}

function bodyHeaders(body: unknown, hasFile: boolean): Record<string, string> {
  const h: Record<string, string> = {};
  if (!hasFile && body instanceof Object && !(body instanceof FormData)) {
    h['Content-Type'] = 'application/json';
  }
  return h;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, hasFile = false } = options;
  let formData: FormData | undefined;

  if (hasFile && body instanceof FormData) {
    formData = body as FormData;
  }

  let init: RequestInit = {
    method,
    headers: {
      ...authHeaders(getToken(), hasFile),
      ...bodyHeaders(body, hasFile),
    },
  };

  if (formData) {
    // FormData: Content-Type é definido automaticamente pelo navegador (boundary).
  } else if (body !== undefined && !hasFile) {
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new ApiError(0, 'Não foi possível contactar o servidor. Verifique a ligação ou se a API está em execução.');
  }

  if (!res.ok) {
    let message = `Erro ${res.status}`;
    let details: unknown;
    try {
      const data = (await res.json()) as { error?: string; details?: unknown };
      if (data.error) message = data.error;
      details = data.details;
    } catch {
      // resposta sem JSON
    }
    if (res.status === 401 && auth) {
      window.dispatchEvent(new Event('sirabi:unauthorized'));
    }
    throw new ApiError(res.status, message, details);
  }

  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown, auth = true) => request<T>(path, { method: 'POST', body, auth }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Faz upload de um ficheiro único para uma rota multer memoryStorage. */
export async function uploadFile(path: string, file: File, auth = true): Promise<void> {
  const fd = new FormData();
  fd.append('file', file, file.name);
  await request<void>(path, { method: 'POST', body: fd, auth, hasFile: true });
}

/** Descarrega um relatório autenticado (CSV/Excel) como ficheiro. */
export async function downloadReport(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError(0, 'Não foi possível contactar o servidor.');
  }
  if (!res.ok) {
    let message = `Erro ${res.status}`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // resposta sem JSON
    }
    if (res.status === 401) window.dispatchEvent(new Event('sirabi:unauthorized'));
    throw new ApiError(res.status, message);
  }
  const disposition = res.headers.get('content-disposition') || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match ? match[1] : fallbackName;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
