import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://v1.anichin.space';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

function getWatchSlug(input: string): string {
  return input
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/watch\//, '')
    .replace(/^\/|\/$/g, '');
}

function getSeriesSlug(href: string): string {
  return href
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/series\//, '')
    .replace(/^\/|\/$/g, '');
}

function jsonPretty(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function extractIframeSrc(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('//')) {
    return trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
  }
  const match = trimmed.match(/src=["']([^"']+)["']/i);
  if (match?.[1]) {
    return match[1].startsWith('//') ? `https:${match[1]}` : match[1];
  }
  return '';
}

export async function GET(req: NextRequest) {
  const slugParam =
    req.nextUrl.searchParams.get('slug')?.trim() ||
    req.nextUrl.searchParams.get('id')?.trim() ||
    req.nextUrl.searchParams.get('url')?.trim() ||
    '';

  const slug = getWatchSlug(slugParam);

  if (!slug) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter ?slug= wajib diisi (contoh: ?slug=ancient-war-soul-episode-01-sub-indo)',
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      400
    );
  }

  try {
    const targetUrl = `${BASE_URL}/watch/${slug}`;
    const res = await fetch(targetUrl, {
      headers: HEADERS,
      cache: 'no-store',
    });

    if (!res.ok) {
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: res.status,
          statusMessage: res.statusText || 'Error',
          message: `Gagal mengambil data watch Anichin: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'v1.anichin.space',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const title =
      $('main h1').first().text().trim() ||
      $('meta[property="og:title"]').attr('content')?.split(' - ')[0]?.trim() ||
      $('title').text().trim();

    const thumbnail =
      $('meta[property="og:image"]').attr('content')?.trim() ||
      $('main img').first().attr('src') ||
      '';

    // Link kembali ke halaman detail series (jika ada)
    const seriesHref = $('main a[href^="/series/"]').first().attr('href') || '';
    const seriesSlug = seriesHref ? getSeriesSlug(seriesHref) : null;

    // 1. Ambil default iframe player dari HTML
    const defaultIframe =
      extractIframeSrc($('main iframe').first().attr('src') || '') ||
      extractIframeSrc($('iframe').first().attr('src') || '');

    // 2. Ambil daftar server / mirror jika ada di HTML (<select> atau tombol server)
    const servers: { name: string; url: string }[] = [];
    const seenUrls = new Set<string>();

    $('select option').each((_, el) => {
      const label = $(el).text().trim();
      const val = $(el).attr('value')?.trim();
      if (!val || !label) return;

      let decoded = val;
      try {
        if (!val.startsWith('http') && !val.includes('<iframe')) {
          decoded = Buffer.from(val, 'base64').toString('utf-8');
        }
      } catch {
        // abaikan jika bukan base64
      }

      const url = extractIframeSrc(decoded);
      if (url && !seenUrls.has(url)) {
        seenUrls.add(url);
        servers.push({ name: label, url });
      }
    });

    // 3. Ambil semua server dari data JSON SvelteKit di dalam <script>
    if (servers.length === 0) {
      const urlMatches = html.matchAll(
        /(?:embed|player|stream|url|src|iframe)\s*:\s*["']((?:https?:)?\/\/[^"']+)["']/gi
      );

      let idx = 1;
      for (const m of urlMatches) {
        const candidate = extractIframeSrc(m[1] || '');
        if (!candidate || seenUrls.has(candidate)) continue;

        // Skip URL asset/gambar/website sendiri
        if (
          /\.(png|jpe?g|webp|avif|gif|css|js|ico|svg)(\?|$)/i.test(candidate) ||
          candidate.includes('v1.anichin.space') ||
          candidate.includes('cloudflareinsights.com')
        ) {
          continue;
        }

        seenUrls.add(candidate);
        servers.push({
          name: `Server ${idx++}`,
          url: candidate,
        });
      }
    }

    // Pastikan defaultIframe tetap masuk ke list servers jika belum ada
    if (defaultIframe && !seenUrls.has(defaultIframe)) {
      servers.unshift({ name: 'Default', url: defaultIframe });
    }

    // 4. Navigasi prev / next episode
    let prevEpisode: string | null = null;
    let nextEpisode: string | null = null;

    $('main a[href^="/watch/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href') || '';
      const epSlug = getWatchSlug(href);
      const text = $el.text().trim().toLowerCase();

      if (!epSlug || epSlug === slug) return;
      if (text.includes('prev') || text.includes('sebelum')) {
        prevEpisode = epSlug;
      } else if (text.includes('next') || text.includes('selanjut')) {
        nextEpisode = epSlug;
      }
    });

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'watch',
        title,
        slug,
        seriesSlug,
        url: targetUrl,
        thumbnail,
        streamUrl: defaultIframe || servers[0]?.url || '',
        servers,
        prevEpisode,
        nextEpisode,
      },
      source: 'v1.anichin.space',
    });
  } catch (err) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 500,
        statusMessage: 'Internal Server Error',
        message: err instanceof Error ? err.message : 'Unknown error',
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      500
    );
  }
}