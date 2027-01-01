import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.SAMEHADAKU_BASE_URL || 'https://samehadaku.casa',
  'https://samehadaku.li',
  'https://samehadaku.email',
];

interface LatestAnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  episode: string;
  posted_by: string;
  released_on: string;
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
  const path = page > 1 ? `/anime-terbaru/page/${page}/` : '/anime-terbaru/';

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: LatestAnimeItem[] = [];

    $('.post-show ul li').each((_, el) => {
      const linkEl = $(el).find('.thumb a, h2.entry-title a').first();
      const url = linkEl.attr('href')?.trim() || '';
      const title =
        $(el).find('h2.entry-title a, .entry-title').first().text().trim() ||
        linkEl.attr('title')?.trim() ||
        '';

      const thumbnail =
        $(el).find('.thumb img').first().attr('src')?.trim() ||
        $(el).find('.thumb img').first().attr('data-src')?.trim() ||
        '';

      const episode = $(el)
        .find('.dtla span:contains("Episode") author, .dtla span:contains("Episode")')
        .first()
        .text()
        .replace(/Episode\s*/i, '')
        .trim();

      const posted_by = $(el)
        .find('.dtla span:contains("Posted by") author, .dtla span:contains("Posted by")')
        .first()
        .text()
        .replace(/Posted by:?\s*/i, '')
        .trim();

      const released_on = $(el)
        .find('.dtla span:contains("Released on")')
        .first()
        .text()
        .replace(/Released on:?\s*/i, '')
        .trim();

      if (title && url) {
        list.push({
          title,
          slug: extractSlug(url),
          url,
          thumbnail,
          episode,
          posted_by,
          released_on,
        });
      }
    });

    // Ambil total halaman dari pagination
    const lastPageText = $('.pagination a.page-numbers').not('.next, .prev').last().text().trim();
    const total_pages = Number(lastPageText) || page;

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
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