import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.SAMEHADAKU_BASE_URL || 'https://samehadaku.casa',
  'https://samehadaku.li',
  'https://samehadaku.email',
];

interface AnimeListItem {
  title: string;
  slug: string;
  url: string;
  type: string;
  status: string;
  rating: string;
  thumbnail: string;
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
  const sp = req.nextUrl.searchParams;
  const title = sp.get('title') ?? '';
  const status = sp.get('status') ?? '';
  const type = sp.get('type') ?? '';
  const order = sp.get('order') ?? 'title';
  const page = Number(sp.get('page') || '1');

  const query = new URLSearchParams({
    title,
    status,
    type,
    order,
  }).toString();

  const path =
    page > 1
      ? `/daftar-anime-2/page/${page}/?${query}`
      : `/daftar-anime-2/?${query}`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: AnimeListItem[] = [];

    // Format grid hasil filter Samehadaku (article.animpost)
    $('article.animpost, .relat article, .listupd article').each((_, el) => {
      const linkEl = $(el).find('.animposx a, .thumb a, h2.entry-title a').first();
      const url = linkEl.attr('href')?.trim() || '';
      const animeTitle =
        $(el).find('.data .title, h2.entry-title, .title h4').first().text().trim() ||
        linkEl.attr('title')?.trim() ||
        '';

      if (!animeTitle || !url) return;

      list.push({
        title: animeTitle,
        slug: extractSlug(url),
        url,
        type: $(el).find('.type, .typez').first().text().trim(),
        status: $(el).find('.data .type, .status, .epx').last().text().trim(),
        rating: $(el).find('.score, .rating').first().text().trim(),
        thumbnail:
          $(el).find('img').first().attr('src')?.trim() ||
          $(el).find('img').first().attr('data-src')?.trim() ||
          '',
      });
    });

    const lastPageText = $('.pagination a.page-numbers')
      .not('.next, .prev')
      .last()
      .text()
      .trim();
    const total_pages = Number(lastPageText) || page;

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        filters: {
          title: title || null,
          status: status || null,
          type: type || null,
          order,
        },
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