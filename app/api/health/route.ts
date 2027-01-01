import { NextResponse } from 'next/server';

const PROVIDERS = [
  // Donghua
  { id: 'anichin', name: 'Anichin', url: 'https://v1.anichin.space' },
  { id: 'donghive', name: 'Donghive', url: 'https://donghive.com' }, // sesuaikan domain asli

  // Drama
  { id: 'dramawave', name: 'DramaWave', url: 'https://webdracin.com/?sumber=dramawave' }, // sesuaikan domain asli
  { id: 'melolo', name: 'Melolo', url: 'https://melolo.com' }, // sesuaikan domain asli

  // Komik
  { id: 'komikindo', name: 'KomikIndo', url: 'https://komikindo.ch' }, // sesuaikan domain asli
  { id: 'komiku', name: 'Komiku', url: 'https://komiku.id' }, // sesuaikan domain asli

  // Anime
  { id: 'nontonanimeid', name: 'NontonAnimeID', url: 'https://s13.nontonanimeid.boats' },
  { id: 'otakudesu', name: 'Otakudesu', url: 'https://otakudesu.host/' },
  { id: 'samehadaku', name: 'Samehadaku', url: 'https://samehadaku.casa' },
];

const TIMEOUT_MS = 12000; // 12 detik agar tidak mudah false-DOWN
const SLOW_THRESHOLD_MS = 3500; // > 3.5 detik baru dianggap SLOW

async function fetchWithTimeout(url: string, method: 'HEAD' | 'GET') {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    return await fetch(url, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function checkProvider(provider: { id: string; name: string; url: string }) {
  const start = performance.now();

  try {
    // Coba HEAD dulu karena lebih cepat
    let res = await fetchWithTimeout(provider.url, 'HEAD');

    // Jika HEAD ditolak (403/405/400), fallback ke GET
    if (res.status === 405 || res.status === 403 || res.status === 400) {
      res = await fetchWithTimeout(provider.url, 'GET');
    }

    const ms = Math.round(performance.now() - start);
    const ok = res.status < 500;
    const status = !ok ? 'DOWN' : ms > SLOW_THRESHOLD_MS ? 'SLOW' : 'ONLINE';

    return {
      id: provider.id,
      name: provider.name,
      url: provider.url,
      status,
      httpCode: res.status,
      ms,
    };
  } catch (err) {
    const ms = Math.round(performance.now() - start);
    return {
      id: provider.id,
      name: provider.name,
      url: provider.url,
      status: 'DOWN',
      httpCode: 0,
      ms,
      error: err instanceof Error ? err.name : 'UnknownError',
    };
  }
}

export async function GET() {
  const results = await Promise.all(PROVIDERS.map(checkProvider));

  return NextResponse.json(
    {
      status: 'success',
      checkedAt: new Date().toISOString(),
      providers: results,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}