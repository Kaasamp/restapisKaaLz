import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { fetchViaProxy } from '@/lib/proxyFetch';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface AnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  episode: string;
  day_or_rating: string;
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
  let lastError = 'Semua domain Otakudesu tidak dapat diakses.';

  for (const domain of DOMAINS) {
    try {
      const res = await fetchViaProxy(`${domain}${path}`, {
        timeoutMs: 12000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${domain}/`,
        },
      });

      if (res.ok) {
        const html = await res.text();
        if (
          html.includes('Performing security verification') ||
          html.includes('cf-mitigated') ||
          html.includes('Just a moment...')
        ) {
          lastStatus = 403;
          lastError = `Domain ${domain} sedang mengaktifkan verifikasi Cloudflare.`;
          continue;
        }
        return { html, domain };
      }

      lastStatus = res.status;
      lastError = res.statusText || `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw { status: lastStatus, message: lastError };
}

function extractDetpost(
  $: cheerio.CheerioAPI,
  root: ReturnType<cheerio.CheerioAPI>
): AnimeItem[] {
  const list: AnimeItem[] = [];

  root.find('.venz ul li .detpost').each((_, el) => {
    const title =
      $(el).find('h2.jdlflm').text().trim() ||
      $(el).find('h2').first().text().trim();
    const url = $(el).find('.thumb a').attr('href')?.trim() || '';
    const thumbnail =
      $(el).find('.thumbz img').attr('src')?.trim() ||
      $(el).find('img').attr('src')?.trim() ||
      '';
    const episode = $(el).find('.epz').text().trim();
    const day_or_rating = $(el).find('.epztipe').text().trim();
    const date = $(el).find('.newnime').text().trim();

    const cleanPath = url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
    const slug = cleanPath.split('/').filter(Boolean).pop() || '';

    if (title && url) {
      list.push({
        title,
        slug,
        url,
        thumbnail,
        episode,
        day_or_rating,
        date,
      });
    }
  });

  return list;
}

export async function GET(req: NextRequest) {
  const page = Math.max(
    1,
    Number(req.nextUrl.searchParams.get('page') || '1') || 1
  );
  const type = req.nextUrl.searchParams.get('type') || 'ongoing'; // ongoing | complete | home

  const path =
    type === 'home'
      ? '/'
      : type === 'complete'
        ? page > 1
          ? `/complete-anime/page/${page}/`
          : '/complete-anime/'
        : page > 1
          ? `/ongoing-anime/page/${page}/`
          : '/ongoing-anime/';

  try {
    const { html, domain } = await fetchWithFallback(path);
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    if (type === 'home') {
      const sections = $('.venutama .rseries');
      const ongoing = extractDetpost($, sections.eq(0));
      const complete = extractDetpost($, sections.eq(1));

      return prettyJson({
        status: 'success',
        creator: 'KaaLz',
        statusCode: 200,
        statusMessage: 'OK',
        message: '',
        ok: true,
        data: {
          ongoing_count: ongoing.length,
          complete_count: complete.length,
          ongoing,
          complete,
        },
        source,
      });
    }

    const results = extractDetpost($, $('.venutama'));

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        type,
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