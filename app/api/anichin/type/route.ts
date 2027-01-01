import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://v1.anichin.space';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

const VALID_TYPES = ['donghua', 'live-action', 'movie', 'special'];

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
  const typeParam = (
    req.nextUrl.searchParams.get('type') ||
    req.nextUrl.searchParams.get('slug') ||
    ''
  )
    .trim()
    .toLowerCase();
  const pageParam = Number(req.nextUrl.searchParams.get('page') || '1');
  const safePage = Number.isNaN(pageParam) || pageParam < 1 ? 1 : pageParam;

  const isAll = !typeParam || typeParam === 'semua' || typeParam === 'all';

  if (!isAll && !VALID_TYPES.includes(typeParam)) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: `Tipe "${typeParam}" tidak valid. Gunakan: semua, donghua, live-action, movie, atau special.`,
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      400
    );
  }

  try {
    const query = new URLSearchParams();
    if (!isAll) query.set('type', typeParam);
    if (safePage > 1) query.set('page', String(safePage));

    const queryString = query.toString();
    const targetUrl = queryString ? `${BASE_URL}/series?${queryString}` : `${BASE_URL}/series`;

    const res = await fetch(targetUrl, {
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
          message: `Gagal mengambil data tipe "${typeParam || 'semua'}": HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'v1.anichin.space',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    // Ambil info pagination dari script SvelteKit jika tersedia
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

      // Cek badge COMPLETED di pojok kiri atas jika ada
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
          ? `Tidak ada series untuk tipe "${isAll ? 'semua' : typeParam}".`
          : safePage > totalPages
            ? `Halaman ${safePage} tidak tersedia. Total halaman hanya ${totalPages}.`
            : '',
      ok: true,
      data: {
        mode: 'type',
        selectedType: isAll ? 'semua' : typeParam,
        options: ['semua', ...VALID_TYPES],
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