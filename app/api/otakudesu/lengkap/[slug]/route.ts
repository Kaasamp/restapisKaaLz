import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface DownloadLink {
  host: string;
  url: string;
}

interface DownloadQuality {
  quality: string;
  size: string;
  links: DownloadLink[];
}

interface CompleteEpisode {
  title: string;
  downloads: DownloadQuality[];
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
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const path = `/lengkap/${encodeURIComponent(slug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const title =
      $('.jdlrx h1').first().text().trim() ||
      $('h1').first().text().trim();

    const thumbnail =
      $('.fotoanime img').first().attr('src')?.trim() ||
      $('.imganime img').first().attr('src')?.trim() ||
      '';

    const episodes: CompleteEpisode[] = [];

    // Ambil blok download per episode yang ada di halaman lengkap
    $('.download .episodelist, .download ul, .batchlink').each((_, block) => {
      const heading =
        $(block).prev('h4, h3, .smokelurl, .monktit').text().trim() ||
        $(block).find('h4').first().text().trim() ||
        title;

      const downloads: DownloadQuality[] = [];

      $(block)
        .find('li')
        .each((__, li) => {
          const quality = $(li).find('strong').first().text().trim();
          const size = $(li).find('i').first().text().trim();
          const links: DownloadLink[] = [];

          $(li)
            .find('a')
            .each((___, a) => {
              const host = $(a).text().trim();
              const url = $(a).attr('href')?.trim() || '';
              if (host && url) {
                links.push({ host, url });
              }
            });

          if (quality || links.length > 0) {
            downloads.push({ quality, size, links });
          }
        });

      if (downloads.length > 0) {
        episodes.push({
          title: heading,
          downloads,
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
        source: 'otakudesu',
      },
      statusCode
    );
  }
}