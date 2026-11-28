export class ApiError extends Error {
  constructor(message, status, fieldErrors) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors ?? {};
  }
}

const OFFLINE_MESSAGE = 'Cannot reach the server. Check your connection and try again.';

let onUnauthorized = null;
/** AuthContext registers a callback so any 401 signs the user out of the UI. */
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(OFFLINE_MESSAGE, 0);
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // A 5xx with no JSON body means the API itself isn't answering
    // (e.g. the dev proxy reporting that the server is down).
    if (!data && res.status >= 500) throw new ApiError(OFFLINE_MESSAGE, res.status);
    if (res.status === 401 && onUnauthorized) onUnauthorized();
    throw new ApiError(data?.message || `Request failed (${res.status}).`, res.status, data?.fieldErrors);
  }
  return data;
}
