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
  try {
    const page = Number(req.nextUrl.searchParams.get('page') || '1');
    const safePage = Number.isNaN(page) || page < 1 ? 1 : page;
    const targetUrl = safePage > 1 ? `${BASE_URL}/page/${safePage}/` : `${BASE_URL}/`;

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
          message: `Gagal mengambil Latest Release Donghive: HTTP ${res.status}`,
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
      sub: string;
      isHot: boolean;
    }[] = [];

    $('.listupd.normal .excstf article.bs').each((_, el) => {
      const $el = $(el);
      const link = $el.find('a').first();
      const url = link.attr('href') || '';
      const rawTitle = $el.find('.eggtitle').text().trim() || link.attr('title') || '';
      const rawEpisode = $el.find('.eggepisode').text().trim();

      list.push({
        title: rawTitle,
        slug: getSlug(url),
        url,
        thumbnail: $el.find('img').attr('src') || '',
        episode: cleanEpisode(rawEpisode),
        type: $el.find('.eggtype').text().trim() || '',
        sub: $el.find('.bt .sb').text().trim() || '',
        isHot: $el.find('.hotbadge').length > 0,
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
        page: safePage,
        hasNextPage: $('.hpage a.r').length > 0,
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