import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface SearchAnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  status: string;
  rating: string;
  genres: string[];
}

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function extractSlug(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const parts = pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    const cleanPath = url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
    return cleanPath.split('/').filter(Boolean).pop() || '';
  }
}

async function fetchWithFallback(path: string) {
  let lastStatus = 500;
  let lastError = 'Semua domain Otakudesu tidak dapat diakses.';

  for (const domain of DOMAINS) {
    try {
      const res = await fetch(`${domain}${path}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${domain}/`,
        },
        next: { revalidate: 300 },
      });

      if (res.ok) return { res, domain };
      lastStatus = res.status;
      lastError = res.statusText || `HTTP ${res.status}`;
    } catch (err) {
      lastError = String(err);
    }
  }

  throw { status: lastStatus, message: lastError };
}

export async function GET(req: NextRequest) {
  const query =
    req.nextUrl.searchParams.get('q')?.trim() ||
    req.nextUrl.searchParams.get('s')?.trim() ||
    '';
  const page = Math.max(
    1,
    Number(req.nextUrl.searchParams.get('page') || '1') || 1
  );

  if (!query) {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter pencarian ?q= wajib diisi.',
        ok: false,
        data: null,
        source: 'otakudesu',
      },
      400
    );
  }

  const path =
    page > 1
      ? `/page/${page}/?s=${encodeURIComponent(query)}&post_type=anime`
      : `/?s=${encodeURIComponent(query)}&post_type=anime`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const results: SearchAnimeItem[] = [];

    $('ul.chivsrc li').each((_, el) => {
      const card = $(el);
      const titleLink = card.find('h2 a').first();
      const title = titleLink.text().trim();
      const url = titleLink.attr('href')?.trim() || '';
      const thumbnail =
        card.find('img').first().attr('src')?.trim() ||
        card.find('img').first().attr('data-src')?.trim() ||
        '';
      const slug = extractSlug(url);

      const genres: string[] = [];
      let status = '';
      let rating = '';

      card.find('.set').each((__, setEl) => {
        const text = $(setEl).text().trim();
        if (/^Genres\s*:/i.test(text)) {
          $(setEl)
            .find('a')
            .each((___, gEl) => {
              const g = $(gEl).text().trim();
              if (g) genres.push(g);
            });
        } else if (/^Status\s*:/i.test(text)) {
          status = text.replace(/^Status\s*:\s*/i, '').trim();
        } else if (/^Rating\s*:/i.test(text)) {
          rating = text.replace(/^Rating\s*:\s*/i, '').trim();
        }
      });

      if (title && url) {
        results.push({
          title,
          slug,
          url,
          thumbnail,
          status,
          rating,
          genres,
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
        query,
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