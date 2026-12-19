// Server-side only. A preview may point at the future canonical origin without
// granting permission to index the preview host itself.
function publicOrigin() {
  if (!process.env.SITE_URL) return;
  try {
    const url = new URL(process.env.SITE_URL);
    if (
      url.protocol === 'https:' &&
      url.href === url.origin + '/' &&
      !url.username &&
      !url.password &&
      url.hostname.includes('.') &&
      !/^(?:[\d.]+|.*\.(?:localhost|local|test|invalid|example))$/.test(url.hostname)
    )
      return url;
  } catch {
    // Invalid configuration falls back to a non-indexable local preview.
  }
}

export function siteFor(host: string | null) {
  const configured = publicOrigin();
  const local = host?.match(/^(localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?$/i);
  const fallback = local && Number(local[2] || 80) <= 65535 ? local[0] : '127.0.0.1';
  const indexable =
    !!configured &&
    configured.host === host?.toLowerCase() &&
    process.env.NODE_ENV === 'production' &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') &&
    process.env.SITE_INDEXABLE === 'true';
  return { origin: configured?.origin ?? 'http://' + fallback, indexable };
}
