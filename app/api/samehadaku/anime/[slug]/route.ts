import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.SAMEHADAKU_BASE_URL || 'https://samehadaku.casa',
  'https://samehadaku.li',
  'https://samehadaku.email',
];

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

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const path = `/anime/${encodeURIComponent(slug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const title = $('h1.entry-title').first().text().trim();
    const thumbnail =
      $('.thumb img').first().attr('src')?.trim() ||
      $('.infoanime img').first().attr('src')?.trim() ||
      '';
    const synopsis = $('.entry-content p, .desc p')
      .map((_, el) => $(el).text().trim())
      .get()
      .filter(Boolean)
      .join('\n');

    const rating =
      $('.rating-area .archiveanime-rating span, [itemprop="ratingValue"]')
        .first()
        .text()
        .trim() || '';

    const genres: string[] = [];
    $('.genre-info a, .genxed a').each((_, el) => {
      const g = $(el).text().trim();
      if (g) genres.push(g);
    });

    const info: Record<string, string> = {};
    $('.spe span').each((_, el) => {
      const label = $(el).find('b').text().replace(':', '').trim().toLowerCase();
      const val = $(el)
        .text()
        .replace($(el).find('b').text(), '')
        .trim();
      if (label && val) info[label] = val;
    });

    const episodes: { title: string; slug: string; url: string; date: string }[] = [];
    $('.lstepsiode ul li').each((_, el) => {
      const a = $(el).find('.epsleft .lchx a, a').first();
      const epTitle = a.text().trim();
      const epUrl = a.attr('href')?.trim() || '';
      const date = $(el).find('.epsleft .date, .date').first().text().trim();

      if (epTitle && epUrl) {
        episodes.push({
          title: epTitle,
          slug: extractSlug(epUrl),
          url: epUrl,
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
        title,
        slug,
        url: `${domain}${path}`,
        thumbnail,
        rating,
        genres,
        info,
        synopsis,
        episode_count: episodes.length,
        episodes,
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