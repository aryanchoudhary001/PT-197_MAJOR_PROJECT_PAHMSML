export class ApiRequestError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: string;
      isNetworkError?: boolean;
      isTimeout?: boolean;
    }
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = options?.status;
    this.code = options?.code;
    this.isNetworkError = Boolean(options?.isNetworkError);
    this.isTimeout = Boolean(options?.isTimeout);
  }
}

// Uses relative /api/... URLs when frontend and Express run on one Render service.
// If VITE_API_BASE_URL is ever set for separate hosting, prepend it cleanly.
function resolveApiUrl(url: string): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (!configuredBase || !url.startsWith('/')) {
    return url;
  }
  return `${configuredBase}${url}`;
}

export async function fetchJson<T>(
  url: string,
  options?: RequestInit & { timeoutMs?: number; unreachableMessage?: string }
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 25000;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const requestUrl = resolveApiUrl(url);

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiRequestError(
        'Request timed out while waiting for the server. Please try again.',
        { isTimeout: true }
      );
    }
    throw new ApiRequestError(
      options?.unreachableMessage ?? 'Unable to reach the backend service. Please confirm the server is running.',
      { isNetworkError: true }
    );
  }

  window.clearTimeout(timeoutId);

  let parsedBody: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsedBody = await response.json();
    } catch {
      throw new ApiRequestError('Received malformed JSON from the server.', {
        status: response.status,
      });
    }
  } else {
    const text = await response.text();
    try {
      parsedBody = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiRequestError(
        response.ok
          ? 'Server returned an unexpected non-JSON response.'
          : `Server error (HTTP ${response.status}). Please try again.`,
        { status: response.status }
      );
    }
  }

  if (!response.ok) {
    const errObj =
      parsedBody && typeof parsedBody === 'object'
        ? (parsedBody as { error?: unknown; code?: unknown })
        : {};
    const message =
      typeof errObj.error === 'string' && errObj.error.trim()
        ? errObj.error
        : `Request failed with HTTP ${response.status}.`;
    const code = typeof errObj.code === 'string' ? errObj.code : undefined;
    throw new ApiRequestError(message, { status: response.status, code });
  }

  return parsedBody as T;
}
