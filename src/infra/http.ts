// The app's only way out to the network (plan §8): known hosts only, a timeout, no cookies.
// No request carries personal data; the hosts serve public rules and content.

export const ALLOWED_HOSTS = ['operaton.open-regels.nl', 'acc.cprmv.open-regels.nl', 'open-regels.github.io'] as const;

export class HostNotAllowedError extends Error {}

export const TIMEOUT_MS = 15_000;

export async function safeFetch(url: string, init: RequestInit = {}, timeoutMs = TIMEOUT_MS): Promise<Response> {
  const host = new URL(url).host;
  if (!(ALLOWED_HOSTS as readonly string[]).includes(host)) throw new HostNotAllowedError(`Host not allowed: ${host}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, credentials: 'omit', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
