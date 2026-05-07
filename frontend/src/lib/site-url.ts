/**
 * Canonical site origin for Open Graph URLs and share links.
 * Set `NEXT_PUBLIC_SITE_URL` in production (e.g. https://your-app.vercel.app).
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/$/, '')}`;
  return 'http://localhost:3000';
}

/** Client: prefer env, else current origin (dev / preview). */
export function getPublicPageOrigin(): string {
  if (typeof window !== 'undefined') return window.location.origin;
  return getSiteUrl();
}
