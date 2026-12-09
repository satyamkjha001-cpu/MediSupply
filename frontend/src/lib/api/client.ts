
import { env } from "@/lib/env";
import { ApiError } from "@/lib/api/api-error";
import { getCsrfToken } from "@/lib/auth/session";
import type { ApiErrorResponse } from "@/types/api";

export interface RequestOptions extends Omit<RequestInit, "body"> {
  /** Request body. Plain objects/arrays are sent as JSON. */
  body?: unknown;

  /** Called when the server responds with 401. */
  onUnauthorized?: () => void;
}

/**
 * Checks whether the body can be passed directly to fetch.
 * Other values are serialized as JSON.
 */
function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

/**
 * Reads the response body as JSON without throwing.
 * Empty responses are valid and return null.
 */
async function readJson(
  response: Response
): Promise<{ payload: unknown; malformed: boolean }> {
  if (response.status === 204 || response.status === 205) {
    return { payload: null, malformed: false };
  }

  const text = await response.text();

  if (!text) {
    return { payload: null, malformed: false };
  }

  try {
    return {
      payload: JSON.parse(text),
      malformed: false,
    };
  } catch {
    return {
      payload: null,
      malformed: true,
    };
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const {
    body,
    headers,
    onUnauthorized,
    ...rest
  } = options;

  const url = `${env.apiUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const requestHeaders = new Headers(headers);

  // Cookie credentials are managed by the browser. The CSRF cookie is readable
  // by JavaScript only so it can be returned in a header on mutations.
  const method = (rest.method ?? "GET").toUpperCase();
  const isCsrfMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  const isPublicAuthMutation =
    isCsrfMutation &&
    (path === "/auth/login" || path === "/auth/register" || path === "/auth/logout");

  if (isCsrfMutation && !isPublicAuthMutation) {
    const csrfToken = getCsrfToken();
    if (csrfToken && !requestHeaders.has("X-CSRF-Token")) {
      requestHeaders.set("X-CSRF-Token", csrfToken);
    }
  }

  // Serialize request body.
  let requestBody: BodyInit | undefined;

  if (body !== undefined) {
    if (isRawBody(body)) {
      requestBody = body;
    } else {
      requestBody = JSON.stringify(body);

      if (!requestHeaders.has("Content-Type")) {
        requestHeaders.set("Content-Type", "application/json");
      }
    }
  }

  let response: Response;

  try {
    response = await fetch(url, {
      ...rest,
      // HttpOnly cookies are received and sent by the browser with credentials.
      credentials: "include",

      // GET requests retrieve fresh API data by default.
      // Explicit cache options supplied by callers take precedence.
      cache:
        rest.cache ??
        (rest.method === "GET" ? "no-store" : undefined),

      headers: requestHeaders,
      body: requestBody,
    });
  } catch (error) {
    // Preserve request cancellation behavior.
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      "Unable to reach the MediSupply API server. Please ensure the backend is running.",
      0,
      "NETWORK_ERROR"
    );
  }

  const { payload, malformed } = await readJson(response);

  // Handle unsuccessful HTTP responses.
  if (!response.ok) {
    if (response.status === 401) {
      onUnauthorized?.();
      if (typeof window !== "undefined") {
        // Authentication context listens to this event once and clears session
        // state without triggering redirects or repeated /me requests.
        window.dispatchEvent(new CustomEvent("medisupply:unauthorized"));
      }
    }

    throw ApiError.fromResponse(
      (payload ?? {}) as Partial<ApiErrorResponse>,
      response.status
    );
  }

  // Handle invalid JSON responses.
  if (malformed) {
    throw new ApiError(
      "The MediSupply API returned malformed JSON.",
      response.status,
      "INVALID_JSON_RESPONSE"
    );
  }

  return payload as T;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, {
      ...options,
      method: "GET",
    }),

  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, {
      ...options,
      method: "POST",
      body,
    }),

  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, {
      ...options,
      method: "PUT",
      body,
    }),

  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, {
      ...options,
      method: "PATCH",
      body,
    }),

  delete: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, {
      ...options,
      method: "DELETE",
    }),
};
