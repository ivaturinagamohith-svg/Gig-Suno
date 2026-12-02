import { handleStandaloneRequest, handleStandaloneUpload } from './localStore';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let standaloneActive = import.meta.env.VITE_STANDALONE_DEMO === 'true';

export function isStandaloneMode(): boolean {
  return standaloneActive;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const err = error as { message?: string; status?: number; code?: string };
  return new ApiError(
    err?.message || 'The request could not be completed.',
    typeof err?.status === 'number' ? err.status : 400,
    err?.code,
  );
}

interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: FormData | Record<string, unknown> | string | null;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (standaloneActive) {
    try {
      return await handleStandaloneRequest<T>(path, options.method || 'GET', options.body);
    } catch (error) {
      throw toApiError(error);
    }
  }

  const headers = new Headers(options.headers);
  const { body: inputBody, ...requestOptions } = options;
  let body = inputBody;
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...requestOptions,
      body,
      headers,
      credentials: 'same-origin',
    });
  } catch (error) {
    if (path === '/api/auth/me' && typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) {
      standaloneActive = true;
      return handleStandaloneRequest<T>(path, options.method || 'GET', options.body);
    }
    throw error;
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') || '';
  if (path === '/api/auth/me' && (response.status === 404 || !contentType.includes('application/json'))) {
    standaloneActive = true;
    return handleStandaloneRequest<T>(path, options.method || 'GET', options.body);
  }

  const payload: unknown = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const body = typeof payload === 'object' && payload !== null
      ? payload as { error?: string; code?: string }
      : undefined;
    throw new ApiError(
      body?.error || (typeof payload === 'string' ? payload : 'The request could not be completed.'),
      response.status,
      body?.code,
    );
  }
  return payload as T;
}

export async function uploadEvidence(grievanceId: string, file: File, category?: string): Promise<{
  attachment: {
    id: string;
    name: string;
    size: number;
    type: string;
    uploadedAt: string;
    dataUrl: string;
  };
}> {
  if (standaloneActive) {
    try {
      return await handleStandaloneUpload(grievanceId, file, category);
    } catch (error) {
      throw toApiError(error);
    }
  }
  const form = new FormData();
  form.append('file', file, file.name);
  if (category) form.append('category', category);
  return apiRequest(`/api/workers/grievances/${encodeURIComponent(grievanceId)}/evidence`, {
    method: 'POST',
    body: form,
  });
}
