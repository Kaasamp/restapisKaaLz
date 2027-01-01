import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://v1.anichin.space';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

function jsonPretty(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export async function GET() {
  try {
    const res = await fetch(`${BASE_URL}/genres`, {
      headers: HEADERS,
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: res.status,
          statusMessage: res.statusText || 'Error',
          message: `Gagal mengambil daftar genre Anichin: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'v1.anichin.space',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const genres: { name: string; slug: string; url: string }[] = [];
    const seen = new Set<string>();

    $('a[href*="genre="], a[href^="/genres/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href') || '';
      const name = $el.text().trim();
      if (!name) return;

      let slug = '';
      if (href.includes('genre=')) {
        const match = href.match(/genre=([^&]+)/);
        slug = match?.[1] ? decodeURIComponent(match[1]) : '';
      } else {
        slug = href.replace(/^\/genres\//, '').replace(/^\/|\/$/g, '');
      }

      if (!slug || seen.has(slug)) return;
      seen.add(slug);

      genres.push({
        name,
        slug,
        url: `${BASE_URL}/series?genre=${encodeURIComponent(slug)}`,
      });
    });

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'genre-list',
        count: genres.length,
        genres,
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