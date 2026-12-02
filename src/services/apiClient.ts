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

interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: FormData | Record<string, unknown> | string | null;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const { body: inputBody, ...requestOptions } = options;
  let body = inputBody;
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }

  const response = await fetch(path, {
    ...requestOptions,
    body,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') || '';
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
  const form = new FormData();
  form.append('file', file, file.name);
  if (category) form.append('category', category);
  return apiRequest(`/api/workers/grievances/${encodeURIComponent(grievanceId)}/evidence`, {
    method: 'POST',
    body: form,
  });
}
