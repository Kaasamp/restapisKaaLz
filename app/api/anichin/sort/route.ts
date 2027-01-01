import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://v1.anichin.space';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

const SORT_MAP: Record<string, string> = {
  update: 'update',
  'latest-update': 'update',
  latest_update: 'update',
  latest: 'latest',
  'latest-added': 'latest',
  latest_added: 'latest',
  az: 'az',
  'a-z': 'az',
  za: 'za',
  'z-a': 'za',
  popular: 'popular',
  rating: 'rating',
};

const VALID_OPTIONS = [
  { key: 'update', label: 'Latest Update' },
  { key: 'latest', label: 'Latest Added' },
  { key: 'az', label: 'A-Z' },
  { key: 'za', label: 'Z-A' },
  { key: 'popular', label: 'Popular' },
  { key: 'rating', label: 'Rating' },
];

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
  const rawSort = (
    req.nextUrl.searchParams.get('sort') ||
    req.nextUrl.searchParams.get('order') ||
    'update'
  )
    .trim()
    .toLowerCase();

  const sortKey = SORT_MAP[rawSort];
  const pageParam = Number(req.nextUrl.searchParams.get('page') || '1');
  const safePage = Number.isNaN(pageParam) || pageParam < 1 ? 1 : pageParam;

  if (!sortKey) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: `Sort "${rawSort}" tidak valid. Gunakan: update (Latest Update), latest (Latest Added), az (A-Z), za (Z-A), popular, atau rating.`,
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      400
    );
  }

  try {
    const query = new URLSearchParams({ sort: sortKey });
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
          message: `Gagal mengambil data sort "${sortKey}": HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'v1.anichin.space',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const totalPagesMatch = html.match(/totalPages:(\d+)/);
    const totalItemsMatch = html.match(/totalItems:(\d+)/);
    const totalPages = totalPagesMatch ? Number(totalPagesMatch[1]) : 1;
    const totalItems = totalItemsMatch ? Number(totalItemsMatch[1]) : 0;

    const list: {
      title: string;
      slug: string;
      url: string;
      thumbnail: string;
      episode: string;
      type: string;
      status: string;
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

      const hasCompletedBadge = $el.text().toUpperCase().includes('COMPLETED');

      list.push({
        title,
        slug,
        url: href.startsWith('http') ? href : `${BASE_URL}${href}`,
        thumbnail: $el.find('img').attr('src') || '',
        episode: cleanEpisode($el.find('.absolute.right-2.top-2 span').first().text().trim()),
        type: $el.find('.absolute.bottom-2.left-2 span').first().text().trim(),
        status: hasCompletedBadge ? 'Completed' : '',
        rating: '',
      });
    });

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message:
        totalItems === 0 && list.length === 0
          ? `Tidak ada series untuk sort "${sortKey}".`
          : safePage > totalPages
            ? `Halaman ${safePage} tidak tersedia. Total halaman hanya ${totalPages}.`
            : '',
      ok: true,
      data: {
        mode: 'sort',
        selectedSort: sortKey,
        options: VALID_OPTIONS,
        page: safePage,
        totalPages,
        totalItems: totalItems || list.length,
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