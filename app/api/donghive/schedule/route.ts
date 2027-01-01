import { NextResponse } from 'next/server';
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

export async function GET() {
  try {
    const res = await fetch(`${BASE_URL}/schedule/`, {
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
          message: `Gagal mengambil jadwal Donghive: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'donghive.vip',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const schedule: {
      day: string;
      count: number;
      list: {
        title: string;
        slug: string;
        url: string;
        thumbnail: string;
        time: string;
        episode: string;
      }[];
    }[] = [];

    $('.bixbox.schedulepage').each((_, box) => {
      const $box = $(box);
      const day = $box.find('.releases h3').first().text().trim();
      if (!day) return;

      const list: {
        title: string;
        slug: string;
        url: string;
        thumbnail: string;
        time: string;
        episode: string;
      }[] = [];

      $box.find('.listupd .bs').each((__, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        const url = link.attr('href') || '';
        const title =
          $el.find('.tt').text().trim() || link.attr('title') || '';

        list.push({
          title,
          slug: getSlug(url),
          url,
          thumbnail: $el.find('img').attr('src') || '',
          time: $el.find('.epx.cndwn').text().trim() || $el.find('.time').text().trim() || '',
          episode: $el.find('.sb').text().trim() || '',
        });
      });

      schedule.push({
        day,
        count: list.length,
        list,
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
        mode: 'schedule',
        totalDays: schedule.length,
        schedule,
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