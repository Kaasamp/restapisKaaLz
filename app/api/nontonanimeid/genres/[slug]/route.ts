import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface GenreAnimeItem {
  title: string;
  title_en: string;
  title_jp: string;
  slug: string;
  url: string;
  thumbnail: string;
  rating: string;
  type: string;
  season: string;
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
  let lastError = 'Semua domain NontonAnimeID tidak dapat diakses.';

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

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();
  const page = Math.max(
    1,
    Number(req.nextUrl.searchParams.get('page') || '1') || 1
  );

  if (!cleanSlug) {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter genre slug wajib diisi.',
        ok: false,
        data: null,
        source: 'nontonanimeid',
      },
      400
    );
  }

  const path =
    page > 1
      ? `/genres/${encodeURIComponent(cleanSlug)}/page/${page}/`
      : `/genres/${encodeURIComponent(cleanSlug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: GenreAnimeItem[] = [];
    const seenUrls = new Set<string>();

    $('.as-anime-grid a.as-anime-card, a.as-anime-card').each((_, el) => {
      const card = $(el);
      const url = card.attr('href')?.trim() || '';
      if (!url || seenUrls.has(url)) return;

      const titleEl = card.find('.as-anime-title').first();
      const title =
        titleEl.attr('data-title-default')?.trim() ||
        titleEl.text().trim() ||
        card.find('img').first().attr('alt')?.trim() ||
        '';
      const title_en = titleEl.attr('data-title-en')?.trim() || '';
      const title_jp = titleEl.attr('data-title-jp')?.trim() || '';

      const imgEl = card.find('.as-card-thumbnail img, img').first();
      const thumbnail =
        imgEl.attr('src')?.trim() ||
        imgEl.attr('data-src')?.trim() ||
        imgEl.attr('data-lazy-src')?.trim() ||
        '';

      const rating = card
        .find('.as-rating')
        .first()
        .text()
        .replace(/⭐/g, '')
        .trim();

      const type = card
        .find('.as-type')
        .first()
        .text()
        .replace(/📺/g, '')
        .trim();

      const season = card
        .find('.as-season')
        .first()
        .text()
        .replace(/📅/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      const synopsis = card
        .find('.as-synopsis')
        .first()
        .text()
        .replace(/\s+/g, ' ')
        .trim();

      const genres: string[] = [];
      card.find('.as-genre-tag').each((__, g) => {
        const gText = $(g).text().trim();
        if (gText) genres.push(gText);
      });

      if (title && url) {
        seenUrls.add(url);
        list.push({
          title,
          title_en,
          title_jp,
          slug: extractSlug(url),
          url,
          thumbnail,
          rating,
          type,
          season,
          synopsis,
          genres,
        });
      }
    });

    const maxAttr = Number($('.ka-pg-jump').attr('data-max') || '0');
    const lastPageText = $('.ka-pagination .ka-pg-btn.is-num')
      .last()
      .text()
      .trim();
    const nextHref = $('link[rel="next"]').attr('href') || '';
    const total_pages =
      maxAttr ||
      Number(lastPageText) ||
      (nextHref ? Math.max(page + 1, 2) : page);

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        genre: cleanSlug,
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