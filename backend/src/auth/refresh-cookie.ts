import type { CookieOptions } from 'express';

export const REFRESH_COOKIE_PATH = '/auth';

/**
 * Options for the httpOnly refresh-token cookie, used to set it and to clear it
 * (clearing only works with the same path and attributes).
 *
 * `SameSite=Strict` works because the SPA and the API are subdomains of one
 * registrable domain — kanbify.gospaleks.rs and kanbify-api.gospaleks.rs are
 * the same *site*, so the cookie travels on the SPA's cross-origin calls. On
 * two unrelated hosts (*.vercel.app and *.azurecontainerapps.io) a Strict
 * cookie would never be sent and every session would end silently when the
 * access token expired. See docs/adr/0001-one-registrable-domain.md.
 *
 * `path: /auth` keeps the cookie off every request except refresh and logout.
 */
export function refreshCookieOptions(
  production: boolean,
  maxAge?: number,
): CookieOptions {
  return {
    httpOnly: true,
    secure: production,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}
