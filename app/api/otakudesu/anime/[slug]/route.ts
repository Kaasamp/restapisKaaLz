import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface EpisodeItem {
  title: string;
  slug: string;
  url: string;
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

function extractSlug(url: string) {
  const cleanPath = url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
  return cleanPath.split('/').filter(Boolean).pop() || '';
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

    const title = $('.jdlrx h1').first().text().trim();
    const thumbnail = $('.fotoanime img').first().attr('src')?.trim() || '';

    const info: Record<string, string> = {};
    $('.infozingle p').each((_, el) => {
      const text = $(el).text().trim();
      const idx = text.indexOf(':');
      if (idx > -1) {
        const key = text
          .slice(0, idx)
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '_');
        const value = text.slice(idx + 1).trim();
        if (key && value) {
          info[key] = value;
        }
      }
    });

    const synopsisParagraphs: string[] = [];
    $('.sinopc p').each((_, el) => {
      const p = $(el).text().trim();
      if (p) synopsisParagraphs.push(p);
    });
    const synopsis = synopsisParagraphs.join('\n\n');

    const episodes: EpisodeItem[] = [];
    const batch: EpisodeItem[] = [];

    $('.episodelist ul li').each((_, el) => {
      const linkEl = $(el).find('a').first();
      const epTitle = linkEl.text().trim();
      const epUrl = linkEl.attr('href')?.trim() || '';
      const date = $(el).find('.zeebr').text().trim();

      if (!epTitle || !epUrl) return;

      const item: EpisodeItem = {
        title: epTitle,
        slug: extractSlug(epUrl),
        url: epUrl,
        date,
      };

      if (epUrl.includes('/batch/')) {
        batch.push(item);
      } else {
        episodes.push(item);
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
        info,
        synopsis,
        episode_count: episodes.length,
        episodes,
        batch,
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