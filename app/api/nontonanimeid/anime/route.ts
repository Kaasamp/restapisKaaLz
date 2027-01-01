import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { fetchViaProxy } from '@/lib/proxyFetch';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface NontonAnimeIdItem {
  title: string;
  title_en: string;
  title_jp: string;
  slug: string;
  url: string;
  thumbnail: string;
  episode: string;
  status: string;
  rating: string;
}

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function fetchWithFallback(path: string) {
  let lastStatus = 500;
  let lastError = 'Semua domain NontonAnimeID tidak dapat diakses.';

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

      if (res.ok) return { res, domain };
      lastStatus = res.status;
      lastError = res.statusText || `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw { status: lastStatus, message: lastError };
}

function extractSlug(url: string) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return url.split('/').filter(Boolean).pop() || '';
  }
}

export async function GET(req: NextRequest) {
  const page = Math.max(
    1,
    Number(req.nextUrl.searchParams.get('page') || '1') || 1
  );
  const query =
    req.nextUrl.searchParams.get('q')?.trim() ||
    req.nextUrl.searchParams.get('s')?.trim() ||
    '';

  const path = query
    ? page > 1
      ? `/page/${page}/?s=${encodeURIComponent(query)}`
      : `/?s=${encodeURIComponent(query)}`
    : page > 1
      ? `/page/${page}/`
      : '/';

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: NontonAnimeIdItem[] = [];
    const seenUrls = new Set<string>();

    const cards = query
      ? $('#main-content .animeseries, .animeseries')
      : $('#postbaru .misha_posts_wrap article.animeseries, #postbaru .animeseries');

    cards.each((_, el) => {
      const card = $(el);
      const linkEl = card.find('.sera a, a').first();
      const url = linkEl.attr('href')?.trim() || '';
      if (!url || seenUrls.has(url)) return;

      const titleSpan = card.find('.title span').first();
      const title =
        titleSpan.attr('data-title-default')?.trim() ||
        titleSpan.text().trim() ||
        card.find('.title').first().text().trim() ||
        card.find('img').first().attr('alt')?.trim() ||
        '';
      const title_en = titleSpan.attr('data-title-en')?.trim() || '';
      const title_jp = titleSpan.attr('data-title-jp')?.trim() || '';

      const imgEl = card.find('.limit img, img').first();
      const thumbnail =
        imgEl.attr('src')?.trim() ||
        imgEl.attr('data-src')?.trim() ||
        imgEl.attr('data-lazy-src')?.trim() ||
        '';

      const episode = card.find('.types.episodes').first().text().trim();
      const status = card.find('.types.status').first().text().trim();
      const rating = card
        .find('.kotakscore')
        .first()
        .text()
        .replace(/★/g, '')
        .trim();

      if (title && url) {
        seenUrls.add(url);
        list.push({
          title,
          title_en,
          title_jp,
          slug: extractSlug(url),
          url,
          thumbnail,
          episode,
          status,
          rating,
        });
      }
    });

    const nextHref = $('link[rel="next"]').attr('href') || '';
    const total_pages = nextHref ? Math.max(page + 1, 2) : page;

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: query ? 'search' : 'home',
        query: query || null,
        page,
        total_pages,
        count: list.length,
        list,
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
        source: 'nontonanimeid',
      },
      statusCode
    );
  }
}