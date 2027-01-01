import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.SAMEHADAKU_BASE_URL || 'https://samehadaku.casa',
  'https://samehadaku.li',
  'https://samehadaku.email',
];

interface SearchAnimeItem {
  id: string;
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  type: string;
  status: string;
  rating: string;
  views: string;
  synopsis: string;
  genres: string[];
}

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function fetchWithFallback(path: string) {
  let lastStatus = 500;
  let lastError = 'Semua domain Samehadaku tidak dapat diakses.';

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

function extractSlug(url: string) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return url.split('/').filter(Boolean).pop() || '';
  }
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
        message: 'Parameter pencarian ?q= atau ?s= wajib diisi.',
        ok: false,
        data: null,
        source: 'samehadaku',
      },
      400
    );
  }

  const path =
    page > 1
      ? `/page/${page}/?s=${encodeURIComponent(query)}`
      : `/?s=${encodeURIComponent(query)}`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: SearchAnimeItem[] = [];

    $('article.animepost, .anime-grid article.animepost, .post-show ul li').each(
      (_, el) => {
        const card = $(el);
        const linkEl = card
          .find('.animposx a, .thumb a, h2.entry-title a, .title h2 a')
          .first();
        const url = linkEl.attr('href')?.trim() || '';
        const title =
          card
            .find('.animposx .data .title h2, h2.entry-title, .title h4, .title')
            .first()
            .text()
            .trim() ||
          linkEl.attr('title')?.trim() ||
          '';

        if (!title || !url) return;

        const idAttr = card.attr('id') || '';
        const id =
          idAttr.replace(/^post-/, '') || linkEl.attr('rel')?.trim() || '';

        const imgEl = card.find('.content-thumb img, .thumb img, img').first();
        const thumbnail =
          imgEl.attr('src')?.trim() || imgEl.attr('data-src')?.trim() || '';

        const type = card
          .find('.content-thumb .type, .typez, .type')
          .first()
          .text()
          .trim();
        const status = card
          .find('.animposx .data .type, .status, .epx')
          .first()
          .text()
          .trim();

        const ratingRaw = card
          .find('.content-thumb .score, .score, .rating')
          .first()
          .text()
          .trim();
        const rating = ratingRaw.replace(/★/g, '').trim();

        const views = card
          .find('.stooltip .metadata .views, .views')
          .first()
          .text()
          .trim();

        const synopsis = card
          .find('.stooltip .ttls, .ttls')
          .first()
          .text()
          .trim();

        const genres: string[] = [];
        card.find('.stooltip .genres .mta a, .genres a').each((__, gEl) => {
          const g = $(gEl).text().trim();
          if (g) genres.push(g);
        });

        list.push({
          id,
          title,
          slug: extractSlug(url),
          url,
          thumbnail,
          type,
          status,
          rating,
          views,
          synopsis,
          genres,
        });
      }
    );

    const paginationText = $('.pagination span').first().text().trim();
    const matchTotal = paginationText.match(/of\s+(\d+)/i);
    const total_pages = matchTotal ? Number(matchTotal[1]) : page;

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
        source: 'samehadaku',
      },
      statusCode
    );
  }
}