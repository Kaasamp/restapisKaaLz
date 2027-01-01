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
  const slugParam = req.nextUrl.searchParams.get('slug')?.trim().toLowerCase();
  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const safePage = Number.isNaN(page) || page < 1 ? 1 : page;

  try {
    // Jika ?slug= tidak diisi -> ambil daftar semua genre dari homepage
    if (!slugParam) {
      const res = await fetch(`${BASE_URL}/`, {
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
            message: `Gagal mengambil daftar genre: HTTP ${res.status}`,
            ok: false,
            data: null,
            source: 'donghive.vip',
          },
          res.status
        );
      }

      const html = await res.text();
      const $ = cheerio.load(html);

      const genres: {
        name: string;
        slug: string;
        url: string;
      }[] = [];

      $('#sidebar ul.genre li a').each((_, el) => {
        const url = $(el).attr('href') || '';
        genres.push({
          name: $(el).text().trim(),
          slug: getSlug(url).replace(/^genres\//, ''),
          url,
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
        source: 'donghive.vip',
      });
    }

    // Jika ?slug= diisi -> ambil daftar donghua berdasarkan genre & page
    const targetUrl =
      safePage > 1
        ? `${BASE_URL}/genres/${encodeURIComponent(slugParam)}/page/${safePage}/`
        : `${BASE_URL}/genres/${encodeURIComponent(slugParam)}/`;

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
          message: `Gagal mengambil genre "${slugParam}": HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'donghive.vip',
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

    $('.listupd article.bs').each((_, el) => {
      const $el = $(el);
      const link = $el.find('a').first();
      const url = link.attr('href') || '';

      list.push({
        title: $el.find('.tt h2').text().trim() || link.attr('title') || '',
        slug: getSlug(url),
        url,
        thumbnail: $el.find('img').attr('src') || '',
        episode: cleanEpisode($el.find('.bt .epx').text().trim()),
        type: $el.find('.typez').text().trim() || '',
        rating: $el.find('.numscore').text().trim() || '',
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
        mode: 'genre',
        genre: slugParam,
        page: safePage,
        hasNextPage: $('.hpage a.r, .pagination a.next').length > 0,
        count: list.length,
        list,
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