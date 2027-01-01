import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface OngoingAnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  episode: string;
  day: string;
  date: string;
}

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function fetchWithFallback(path: string) {
  let lastStatus = 500;
  let lastError = 'Semua domain tidak dapat diakses.';

  for (const domain of DOMAINS) {
    try {
      const res = await fetch(`${domain}${path}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        next: { revalidate: 300 },
      });

      if (res.ok) {
        return { res, domain };
      }
      lastStatus = res.status;
      lastError = res.statusText || `HTTP ${res.status}`;
    } catch (err) {
      lastError = String(err);
    }
  }

  throw { status: lastStatus, message: lastError };
}

export async function GET(req: NextRequest) {
  const page = Math.max(
    1,
    Number(req.nextUrl.searchParams.get('page') || '1') || 1
  );

  const path =
    page > 1 ? `/ongoing-anime/page/${page}/` : '/ongoing-anime/';

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const results: OngoingAnimeItem[] = [];

    $('.venutama .venz ul li .detpost').each((_, el) => {
      const title =
        $(el).find('h2.jdlflm').text().trim() ||
        $(el).find('h2').first().text().trim();
      const url = $(el).find('.thumb a').attr('href')?.trim() || '';
      const thumbnail =
        $(el).find('.thumbz img').attr('src')?.trim() ||
        $(el).find('img').attr('src')?.trim() ||
        '';
      const episode = $(el).find('.epz').text().trim();
      const day = $(el).find('.epztipe').text().trim();
      const date = $(el).find('.newnime').text().trim();

      const cleanPath = url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
      const slug = cleanPath.split('/').filter(Boolean).pop() || '';

      if (title && url) {
        results.push({
          title,
          slug,
          url,
          thumbnail,
          episode,
          day,
          date,
        });
      }
    });

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        page,
        count: results.length,
        results,
      },
      source,
    });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    const statusCode = e.status || 500;

    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode,
        statusMessage: 'Error',
        message: e.message || String(err),
        ok: false,
        data: null,
        source: 'otakudesu',
      },
      statusCode
    );
  }
}