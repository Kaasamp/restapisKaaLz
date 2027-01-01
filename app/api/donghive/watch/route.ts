import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://donghive.vip';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

function getSlug(url: string): string {
  try {
    return new URL(url).pathname.replace(/^\/|\/$/g, '');
  } catch {
    return url.replace(/^\/|\/$/g, '');
  }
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
  const slugParam = req.nextUrl.searchParams.get('slug')?.trim();
  const idParam = req.nextUrl.searchParams.get('id')?.trim();
  const slug = (slugParam || idParam || '').replace(/^\/|\/$/g, '');

  if (!slug) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter ?slug= wajib diisi (contoh: ?slug=renegade-immortal-episode-173-subtitle-indonesia)',
        ok: false,
        data: null,
        source: 'donghive.vip',
      },
      400
    );
  }

  try {
    const targetUrl = slug.startsWith('http') ? slug : `${BASE_URL}/${slug}/`;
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
          message: `Gagal mengambil data watch Donghive: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'donghive.vip',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const title = $('h1.entry-title').first().text().trim() || $('title').text().trim();
    const defaultIframe =
      extractIframeSrc($('#pembed iframe').attr('src') || '') ||
      extractIframeSrc($('.player-embed iframe').attr('src') || '');

    // Ambil daftar server / mirror dari dropdown <select class="mirror">
    const servers: { name: string; url: string }[] = [];
    $('select.mirror option').each((_, el) => {
      const label = $(el).text().trim();
      const val = $(el).attr('value')?.trim();
      if (!val || !label) return;

      let decoded = val;
      try {
        decoded = Buffer.from(val, 'base64').toString('utf-8');
      } catch {
        // biarkan apa adanya jika bukan base64
      }

      const url = extractIframeSrc(decoded);
      if (url) {
        servers.push({ name: label, url });
      }
    });

    // Navigasi prev / next episode
    const prevUrl = $('.naveps .nvs a[rel="prev"]').attr('href') || '';
    const nextUrl = $('.naveps .nvs a[rel="next"]').attr('href') || '';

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
        slug: getSlug(targetUrl),
        url: targetUrl,
        streamUrl: defaultIframe || servers[0]?.url || '',
        servers,
        prevEpisode: prevUrl ? getSlug(prevUrl) : null,
        nextEpisode: nextUrl ? getSlug(nextUrl) : null,
      },
      source: 'donghive.vip',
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
        source: 'donghive.vip',
      },
      500
    );
  }
}