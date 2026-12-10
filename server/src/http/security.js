// Security headers, client address, Origin check and session cookie.

// Scripts only from this server. Inline style="" attributes are used by the views, hence style-src-attr.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

export function applySecurityHeaders(res) {
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

const isLoopback = (address = '') => address === '::1' || address.startsWith('127.') || address.startsWith('::ffff:127.');

/**
 * X-Forwarded-For is honored only when the connection comes from this machine (the IIS proxy).
 * The last entry is the one the proxy appended; earlier ones can be forged by the client.
 * IIS ARR adds the port by default, so it is removed.
 */
export function clientIp(req) {
  const remote = req.socket.remoteAddress ?? '';
  const forwarded = req.headers['x-forwarded-for'];
  if (!forwarded || !isLoopback(remote)) return remote;
  const last = forwarded.split(',').at(-1).trim();
  const match = /^\[([^\]]+)\](?::\d+)?$/.exec(last) ?? /^(\d+\.\d+\.\d+\.\d+)(?::\d+)?$/.exec(last);
  return (match ? match[1] : last).slice(0, 64) || remote;
}

/** State-changing requests must come from this site. */
export function originAllowed(req, publicOrigins) {
  const origin = req.headers.origin?.toLowerCase();
  if (!origin) return false;
  if (publicOrigins.length) return publicOrigins.includes(origin);
  try {
    return new URL(origin).host === req.headers.host?.toLowerCase();
  } catch {
    return false;
  }
}

const cookieName = (secure) => (secure ? '__Host-ps_session' : 'ps_session');

export function readSessionCookie(req, { cookieSecure }) {
  const prefix = `${cookieName(cookieSecure)}=`;
  const pair = (req.headers.cookie ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(prefix));
  return pair ? pair.slice(prefix.length) : '';
}

/** Builds the Set-Cookie value; an empty token clears the cookie. */
export function sessionCookie(token, { cookieSecure }) {
  const parts = [`${cookieName(cookieSecure)}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict'];
  if (cookieSecure) parts.push('Secure');
  if (!token) parts.push('Max-Age=0');
  return parts.join('; ');
}
