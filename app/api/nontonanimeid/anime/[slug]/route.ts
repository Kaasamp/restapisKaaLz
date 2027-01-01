import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { fetchViaProxy } from '@/lib/proxyFetch';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface EpisodeItem {
  episode: string;
  title: string;
  slug: string;
  url: string;
  date: string;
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

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();

  if (!cleanSlug) {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter anime slug wajib diisi.',
        ok: false,
        data: null,
        source: 'nontonanimeid',
      },
      400
    );
  }

  const path = `/anime/${encodeURIComponent(cleanSlug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const title =
      $('h1.entry-title, h1.anime-title, .anime-card__main h1, h1')
        .first()
        .text()
        .replace(/Sub Indo/i, '')
        .trim() || cleanSlug;

    const imgEl = $(
      '.anime-card__sidebar img, .poster img, .entry-content img, .thumb img, meta[property="og:image"]'
    ).first();
    const thumbnail =
      imgEl.attr('src')?.trim() ||
      imgEl.attr('data-src')?.trim() ||
      imgEl.attr('content')?.trim() ||
      '';

    const synopsis =
      $(
        '.synopsis-prose p, .entry-content.series-synops p, .anime-synopsis p, .sinopsis, .synopsis'
      )
        .map((_, el) => $(el).text().trim())
        .get()
        .filter(Boolean)
        .join('\n\n') ||
      $('meta[name="description"]').attr('content')?.trim() ||
      '';

    const rating = $(
      '.anime-card__score, .nilai, .score, .rating strong, .as-rating, .kotakscore'
    )
      .first()
      .text()
      .replace(/[()⭐★]/g, '')
      .trim();

    const genres: string[] = [];
    const seenGenres = new Set<string>();
    $('a[href*="/genres/"], .anime-card__genres a, .genre-info a, .mgen a').each(
      (_, el) => {
        const g = $(el).text().trim();
        if (g && !seenGenres.has(g.toLowerCase())) {
          seenGenres.add(g.toLowerCase());
          genres.push(g);
        }
      }
    );

    const info: Record<string, string> = {};
    $(
      '.details-list li, .info-content .spe span, .anime-card__meta li, .infolist tr'
    ).each((_, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      const idx = text.indexOf(':');
      if (idx > 0) {
        const key = text
          .slice(0, idx)
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '_');
        const val = text.slice(idx + 1).trim();
        if (key && val) info[key] = val;
      }
    });

    const episodes: EpisodeItem[] = [];
    const seenEp = new Set<string>();
    $(
      '.episode-list-items a, .misha_posts_wrap a, .episodelist ul li a, .eplister ul li a, .list-episode a, a[href*="-episode-"]'
    ).each((_, el) => {
      const a = $(el);
      const url = a.attr('href')?.trim() || '';
      if (!url || seenEp.has(url)) return;

      const rawText = a.text().replace(/\s+/g, ' ').trim();
      const epMatch = rawText.match(/(?:Episode|Eps?|Ep\.)\s*\d+/i);
      const episode =
        a.find('.ep-num, .epl-num, .ep').first().text().trim() ||
        (epMatch ? epMatch[0] : '');

      const epTitle =
        a.find('.ep-title, .epl-title').first().text().trim() || rawText;

      const date =
        a
          .find('.ep-date, .epl-date, .date, .ep-time')
          .first()
          .text()
          .trim() || '';

      if (url && rawText) {
        seenEp.add(url);
        episodes.push({
          episode,
          title: epTitle,
          slug: extractSlug(url),
          url,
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
        slug: cleanSlug,
        url: `${domain}${path}`,
        thumbnail,
        rating,
        synopsis,
        genres,
        info,
        total_episodes: episodes.length,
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
        source: 'nontonanimeid',
      },
      statusCode
    );
  }
}