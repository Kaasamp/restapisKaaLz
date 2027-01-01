import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface GenreAnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  studio: string;
  episode: string;
  rating: string;
  season: string;
  synopsis: string;
  genres: string[];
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

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const page = Math.max(
    1,
    Number(req.nextUrl.searchParams.get('page') || '1') || 1
  );

  const path =
    page > 1
      ? `/genres/${encodeURIComponent(slug)}/page/${page}/`
      : `/genres/${encodeURIComponent(slug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const results: GenreAnimeItem[] = [];

    $('.col-anime').each((_, el) => {
      const titleEl = $(el).find('.col-anime-title a').first();
      const title = titleEl.text().trim();
      const url = titleEl.attr('href')?.trim() || '';
      const thumbnail =
        $(el).find('.col-anime-cover img').attr('src')?.trim() ||
        $(el).find('img').attr('src')?.trim() ||
        '';
      const studio = $(el).find('.col-anime-studio').text().trim();
      const episode = $(el).find('.col-anime-eps').text().trim();
      const rating = $(el).find('.col-anime-rating').text().trim();
      const season = $(el).find('.col-anime-date').text().trim();
      const synopsis = $(el).find('.col-synopsis').text().trim();

      const genres: string[] = [];
      $(el)
        .find('.col-anime-genre a')
        .each((_, g) => {
          const name = $(g).text().trim();
          if (name) genres.push(name);
        });

      const cleanPath = url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
      const animeSlug = cleanPath.split('/').filter(Boolean).pop() || '';

      if (title && url) {
        results.push({
          title,
          slug: animeSlug,
          url,
          thumbnail,
          studio,
          episode,
          rating,
          season,
          synopsis,
          genres,
        });
      }
    });

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message:
        results.length === 0
          ? 'Data kosong. Jika struktur HTML berbeda, cek selector .col-anime di halaman genre.'
          : '',
      ok: true,
      data: {
        genre: slug,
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