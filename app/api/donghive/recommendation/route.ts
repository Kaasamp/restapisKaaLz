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
  const genreFilter = req.nextUrl.searchParams.get('genre')?.trim().toLowerCase();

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
          message: `Gagal mengambil recommendation Donghive: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'donghive.vip',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    // Map ID tab ke nama genre (misal: #series-6 -> Adventure)
    const tabLabels: Record<string, string> = {};
    $('.series-gen .nav-tabs li a').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (href.startsWith('#')) {
        tabLabels[href.slice(1)] = $(el).text().trim();
      }
    });

    const tabs: string[] = [];
    const recommendations: Record<
      string,
      {
        title: string;
        slug: string;
        url: string;
        thumbnail: string;
        status: string;
        type: string;
        sub: string;
        isHot: boolean;
      }[]
    > = {};

    $('.series-gen .tab-pane').each((_, pane) => {
      const id = $(pane).attr('id') || '';
      const label = tabLabels[id] || id;
      if (!label) return;

      tabs.push(label);

      const list: {
        title: string;
        slug: string;
        url: string;
        thumbnail: string;
        status: string;
        type: string;
        sub: string;
        isHot: boolean;
      }[] = [];

      $(pane)
        .find('article.bs')
        .each((__, el) => {
          const $el = $(el);
          const link = $el.find('a').first();
          const url = link.attr('href') || '';

          list.push({
            title: $el.find('.tt h2').text().trim() || link.attr('title') || '',
            slug: getSlug(url),
            url,
            thumbnail: $el.find('img').attr('src') || '',
            status: $el.find('.bt .epx').text().trim() || $el.find('.status').text().trim(),
            type: $el.find('.typez').text().trim(),
            sub: $el.find('.bt .sb').text().trim(),
            isHot: $el.find('.hotbadge').length > 0,
          });
        });

      recommendations[label] = list;
    });

    // Jika ada filter ?genre=adventure (opsional)
    if (genreFilter) {
      const matchedKey = Object.keys(recommendations).find(
        (key) => key.toLowerCase() === genreFilter
      );
      const list = matchedKey ? recommendations[matchedKey] : [];

      return jsonPretty({
        status: 'success',
        creator: 'KaaLz',
        statusCode: 200,
        statusMessage: 'OK',
        message: matchedKey ? '' : `Genre "${genreFilter}" tidak ditemukan di tab recommendation.`,
        ok: true,
        data: {
          mode: 'recommendation',
          tabs,
          activeGenre: matchedKey || genreFilter,
          count: list.length,
          list,
        },
        source: 'donghive.vip',
      });
    }

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'recommendation',
        tabs,
        recommendations,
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