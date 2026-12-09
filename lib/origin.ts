export function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  const configured = process.env.APP_ORIGIN;
  if (configured) {
    try {
      return new URL(configured).origin === origin;
    } catch {
      return false;
    }
  }

  const url = new URL(request.url);
  const host = request.headers.get('host');
  // Next can normalize its internal URL to localhost. Use the received
  // browser Host header when there is no configured canonical origin.
  return origin === (host ? url.protocol + '//' + host : url.origin);
}
