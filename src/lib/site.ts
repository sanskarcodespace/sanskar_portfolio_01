// Server-side only. A preview may point at the future canonical origin without
// granting permission to index the preview host itself.
function publicOrigin(value?: string) {
  if (!value || !/^https:\/\/[^/?#\\\s@]+\/?$/i.test(value)) return;
  try {
    const url = new URL(value);
    if (
      !url.port &&
      url.hostname.length <= 253 &&
      url.hostname.includes('.') &&
      url.hostname.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) &&
      !/^(?:[\d.]+|.*\.(?:localhost|local|test|invalid|example|internal))$/.test(url.hostname)
    )
      return url;
  } catch {
    // An invalid origin cannot unlock indexing.
  }
}

export function siteFor(host: string | null) {
  const configured = publicOrigin(process.env.SITE_URL);
  const local = host?.match(/^(localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?$/i);
  // A deployment URL is useful for preview cards, but never grants indexing.
  // Never construct a public origin from visitor-controlled request headers.
  const deployment = process.env.VERCEL_URL
    ? publicOrigin('https://' + process.env.VERCEL_URL)
    : undefined;
  const fallback =
    local && Number(local[2] || 80) <= 65535
      ? 'http://' + local[0]
      : deployment?.origin ?? 'http://127.0.0.1';
  const indexable =
    !!configured &&
    configured.host === host?.toLowerCase() &&
    process.env.NODE_ENV === 'production' &&
    process.env.VERCEL_ENV === 'production' &&
    process.env.SITE_INDEXABLE === 'true';
  return { origin: configured?.origin ?? fallback, indexable };
}
