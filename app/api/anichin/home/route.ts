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
    .replace(/^\/watch\//, '')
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
  try {
    const page = Number(req.nextUrl.searchParams.get('page') || '1');
    const safePage = Number.isNaN(page) || page < 1 ? 1 : page;
    const targetUrl =
      safePage > 1 ? `${BASE_URL}/series?order=update&page=${safePage}` : `${BASE_URL}/`;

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
          message: `Gagal mengambil data Anichin: HTTP ${res.status}`,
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
      status: string;
      rating: string;
    }[] = [];

    $('section[aria-labelledby="latest-releases"] a[href^="/watch/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href') || '';
      const url = href.startsWith('http') ? href : `${BASE_URL}${href}`;
      const title = $el.find('h3').first().text().trim();
      const thumbnail = $el.find('img').attr('src') || '';
      const episode = cleanEpisode($el.find('.relative div.absolute').first().text().trim());

      let status = '';
      let type = '';
      $el.find('span').each((__, s) => {
        const text = $(s).text().trim();
        if (text.startsWith('Status:')) status = text.replace('Status:', '').trim();
        if (text.startsWith('Type:')) type = text.replace('Type:', '').trim();
      });

      list.push({
        title,
        slug: getSlug(href),
        url,
        thumbnail,
        episode,
        type,
        status,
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
        mode: 'latest',
        query: null,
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