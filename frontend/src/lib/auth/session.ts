const CSRF_COOKIE_NAMES = ["ms_csrf", "__Host-ms_csrf"] as const;

/**
 * Reads the backend-issued, JavaScript-readable CSRF cookie.
 *
 * The access token remains HttpOnly and must never be read here. The returned
 * value is sent only in X-CSRF-Token for state-changing authenticated requests.
 */
export function getCsrfToken(): string | null {
  if (typeof document === "undefined") return null;

  for (const cookie of document.cookie.split(";")) {
    const separatorIndex = cookie.indexOf("=");
    const name = cookie.slice(0, separatorIndex).trim();

    if (CSRF_COOKIE_NAMES.includes(name as (typeof CSRF_COOKIE_NAMES)[number])) {
      return decodeURIComponent(cookie.slice(separatorIndex + 1));
    }
  }

  return null;
}
