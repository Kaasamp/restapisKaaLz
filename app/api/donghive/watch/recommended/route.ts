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
          message: `Gagal mengambil recommended series: HTTP ${res.status}`,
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
      status: string;
      type: string;
      sub: string;
    }[] = [];

    $('.bixbox:contains("Recommended Series") article.bs').each((_, el) => {
      const $el = $(el);
      const link = $el.find('a').first();
      const url = link.attr('href') || '';
      if (!url) return;

      list.push({
        title: $el.find('.tt h2, .tt').first().text().trim() || link.attr('title') || '',
        slug: getSlug(url),
        url,
        thumbnail: $el.find('img').attr('src') || '',
        status: $el.find('.bt .epx').text().trim() || $el.find('.status').text().trim(),
        type: $el.find('.typez').text().trim(),
        sub: $el.find('.bt .sb').text().trim(),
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
        mode: 'recommended-series',
        slug: getSlug(targetUrl),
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