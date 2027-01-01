import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.SAMEHADAKU_BASE_URL || 'https://samehadaku.casa',
  'https://samehadaku.li',
  'https://samehadaku.email',
];

interface AnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  episode: string;
  type: string;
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
  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const q = req.nextUrl.searchParams.get('q')?.trim() || '';

  const path = q
    ? `/?s=${encodeURIComponent(q)}`
    : page > 1
    ? `/anime-terbaru/page/${page}/`
    : '/anime-terbaru/';

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: AnimeItem[] = [];

    // Selector standar tema Samehadaku (post-show / animepost)
    $('.post-show ul li, .relat article.animpost, article.animpost').each(
      (_, el) => {
        const linkEl = $(el).find('.thumb a, .animposx a, h2.entry-title a').first();
        const url = linkEl.attr('href')?.trim() || '';
        const title =
          $(el).find('h2.entry-title, .data .title, .title h4').first().text().trim() ||
          linkEl.attr('title')?.trim() ||
          '';

        const thumbnail =
          $(el).find('img').first().attr('src')?.trim() ||
          $(el).find('img').first().attr('data-src')?.trim() ||
          '';

        const episode = $(el)
          .find('.dtla author, .dtla span:contains("Episode"), .epz')
          .first()
          .text()
          .replace(/Episode\s*/i, '')
          .trim();

        const type = $(el).find('.type, .typez').first().text().trim();
        const rating = $(el).find('.score, .rating').first().text().trim();

        if (title && url) {
          list.push({
            title,
            slug: extractSlug(url),
            url,
            thumbnail,
            episode,
            type,
            rating,
          });
        }
      }
    );

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: q ? 'search' : 'latest',
        query: q || null,
        page,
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