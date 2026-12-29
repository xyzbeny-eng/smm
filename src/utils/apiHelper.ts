/**
 * Safe API Response Parser
 * Prevents "Unexpected token '<', "<html><hea"... is not valid JSON" errors
 * when server or proxy returns an HTML error page.
 */

export interface ApiResponse<T = any> {
  ok: boolean;
  status: number;
  data: T;
  error?: string;
}

export async function parseApiResponse<T = any>(res: Response): Promise<ApiResponse<T>> {
  const contentType = res.headers.get('content-type') || '';
  let data: any = {};

  try {
    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      try {
        data = JSON.parse(text);
      } catch {
        // Response was HTML (e.g. 404/500 page) or non-JSON plain text
        data = {
          error: res.ok
            ? 'Server returned non-JSON response'
            : res.status === 429
            ? 'Too many requests in a short window — please wait a few seconds and refresh.'
            : res.status === 403
            ? 'you are block by owner because of behavior'
            : `Server error (${res.status} ${res.statusText || 'Failed'}). Please try again.`
        };
      }
    }
  } catch (err: any) {
    data = {
      error: `Failed to process response: ${err?.message || 'Network error'}`
    };
  }

  let errorMessage = data?.error;
  if (!errorMessage && !res.ok) {
    if (res.status === 429) {
      errorMessage = 'Too many requests in a short window — please wait a few seconds and refresh.';
    } else if (res.status === 403) {
      errorMessage = 'you are block by owner because of behavior';
    } else {
      errorMessage = `Request failed with status ${res.status}`;
    }
  }

  return {
    ok: res.ok && !data?.error,
    status: res.status,
    data,
    error: errorMessage,
  };
}
