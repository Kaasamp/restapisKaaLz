export async function fetchViaProxy(
  targetUrl: string,
  init?: RequestInit & { timeoutMs?: number }
): Promise<Response> {
  const workerUrl = process.env.PROXY_WORKER_URL?.trim();
  const proxySecret = process.env.PROXY_SECRET?.trim();
  const timeoutMs = init?.timeoutMs ?? 12000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (workerUrl) {
      const base = workerUrl.replace(/\/+$/, '');
      const proxiedEndpoint = `${base}/?url=${encodeURIComponent(targetUrl)}`;
      const headers = new Headers(init?.headers);

      if (proxySecret) {
        headers.set('x-proxy-secret', proxySecret);
      }

      return await fetch(proxiedEndpoint, {
        ...init,
        headers,
        signal: controller.signal,
        cache: 'no-store',
      });
    }

    const headers = new Headers(init?.headers);
    if (!headers.has('User-Agent')) {
      headers.set(
        'User-Agent',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      );
    }

    return await fetch(targetUrl, {
      ...init,
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}