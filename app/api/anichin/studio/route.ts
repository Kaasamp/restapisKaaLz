import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://v1.anichin.space';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

function getSlug(href: string): string {
  return href
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/series\//, '')
    .replace(/^\/|\/$/g, '');
}

function cleanEpisode(text: string): string {
  return text.replace(/episode|ep/gi, '').trim();
}

function jsonPretty(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export async function GET(req: NextRequest) {
  const studioParam =
    req.nextUrl.searchParams.get('studio')?.trim().toLowerCase() ||
    req.nextUrl.searchParams.get('slug')?.trim().toLowerCase();
  const pageParam = Number(req.nextUrl.searchParams.get('page') || '1');
  const safePage = Number.isNaN(pageParam) || pageParam < 1 ? 1 : pageParam;

  if (!studioParam) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter ?studio= atau ?slug= wajib diisi (contoh: ?studio=210-animation)',
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      400
    );
  }

  try {
    const query = new URLSearchParams({ studio: studioParam });
    if (safePage > 1) query.set('page', String(safePage));

    const res = await fetch(`${BASE_URL}/series?${query.toString()}`, {
      headers: HEADERS,
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: res.status,
          statusMessage: res.statusText || 'Error',
          message: `Gagal mengambil studio "${studioParam}": HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'v1.anichin.space',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const list: {
      title: string;
      slug: string;
      url: string;
      thumbnail: string;
      episode: string;
      type: string;
      rating: string;
    }[] = [];
    const seen = new Set<string>();

    $('main a[href^="/series/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href') || '';
      const slug = getSlug(href);

      if (!slug || seen.has(slug) || $el.find('img').length === 0) return;
      seen.add(slug);

      const title =
        $el.find('h3').first().text().trim() || $el.find('img').attr('alt')?.trim() || '';
      if (!title) return;

      list.push({
        title,
        slug,
        url: href.startsWith('http') ? href : `${BASE_URL}${href}`,
        thumbnail: $el.find('img').attr('src') || '',
        episode: cleanEpisode($el.find('.absolute.right-2.top-2 span').first().text().trim()),
        type: $el.find('.absolute.bottom-2.left-2 span').first().text().trim(),
        rating: '',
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
        mode: 'studio',
        studio: studioParam,
        page: safePage,
        count: list.length,
        list,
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