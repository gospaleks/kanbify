/**
 * Parses CORS_ORIGIN — a comma-separated list of exact origins — for both the
 * HTTP API (main.ts) and the socket.io gateways (CorsIoAdapter), so the two can
 * never disagree.
 *
 * A wildcard is refused: the API is called with credentials (the refresh
 * cookie), and a wildcard with credentials would let any site ask. In
 * production every origin must be https.
 */
export function parseCorsOrigins(value: string, production = false): string[] {
  const origins = value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (origins.length === 0) {
    throw new Error('must list at least one origin');
  }

  for (const origin of origins) {
    if (origin === '*') {
      throw new Error('must not be a wildcard');
    }

    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(`"${origin}" is not an origin`);
    }

    if (url.origin !== origin) {
      throw new Error(
        `"${origin}" must be a bare origin such as https://example.com (no path or trailing slash)`,
      );
    }

    if (production && url.protocol !== 'https:') {
      throw new Error(`"${origin}" must use https in production`);
    }
  }

  return origins;
}
