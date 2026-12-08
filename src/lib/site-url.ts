// The one public address of the site. Search engines should only index this host.
export const SITE_URL = "https://deonahawaiiart.com";

const PUBLIC_HOSTS = new Set(["deonahawaiiart.com", "www.deonahawaiiart.com"]);

/** True when a request's Host header is the real site, not a test or preview address. */
export function isPublicHost(host: string | null): boolean {
  if (!host) return false;
  return PUBLIC_HOSTS.has(host.split(":")[0].toLowerCase());
}

/** Absolute URL for a site path or an already absolute URL. */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}
