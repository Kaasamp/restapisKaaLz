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

function parsePopularList($: cheerio.CheerioAPI, selector: string) {
  const items: {
    rank: number;
    title: string;
    slug: string;
    url: string;
    thumbnail: string;
    genres: string[];
    rating: string;
  }[] = [];

  $(`${selector} ul li`).each((_, el) => {
    const $el = $(el);
    const link = $el.find('.leftseries h4 a').first();
    const url = link.attr('href') || '';
    const genres = $el
      .find('.leftseries span a')
      .map((__, g) => $(g).text().trim())
      .get();

    items.push({
      rank: Number($el.find('.ctr').text().trim()) || items.length + 1,
      title: link.text().trim(),
      slug: getSlug(url),
      url,
      thumbnail: $el.find('.imgseries img').attr('src') || '',
      genres,
      rating: $el.find('.numscore').text().trim() || '',
    });
  });

  return items;
}

export async function GET(req: NextRequest) {
  const rangeParam = req.nextUrl.searchParams.get('range')?.trim().toLowerCase();

  try {
    const res = await fetch(`${BASE_URL}/`, {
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
          message: `Gagal mengambil Donghua Populer: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'donghive.vip',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const popular = {
      weekly: parsePopularList($, '.wpop-weekly'),
      monthly: parsePopularList($, '.wpop-monthly'),
      alltime: parsePopularList($, '.wpop-alltime'),
    };

    // Jika ada filter ?range=weekly | monthly | alltime (atau all)
    if (rangeParam) {
      const key =
        rangeParam === 'all' ? 'alltime' : (rangeParam as keyof typeof popular);
      if (key in popular) {
        const list = popular[key];
        return jsonPretty({
          status: 'success',
          creator: 'KaaLz',
          statusCode: 200,
          statusMessage: 'OK',
          message: '',
          ok: true,
          data: {
            mode: 'popular',
            range: key,
            count: list.length,
            list,
          },
          source: 'donghive.vip',
        });
      }
    }

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'popular',
        ranges: ['weekly', 'monthly', 'alltime'],
        popular,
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