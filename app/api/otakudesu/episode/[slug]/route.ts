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

interface MirrorServer {
  name: string;
  data_content: string;
  decoded_payload: Record<string, unknown> | null;
}

interface MirrorGroup {
  quality: string;
  servers: MirrorServer[];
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

function decodeMirrorPayload(base64: string): Record<string, unknown> | null {
  try {
    const raw = Buffer.from(base64, 'base64').toString('utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const path = `/episode/${encodeURIComponent(slug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const title =
      $('h1.posttl').first().text().trim() || $('.posttl').first().text().trim();

    const default_stream_url =
      $('#pembed iframe').first().attr('src')?.trim() ||
      $('.responsive-embed-stream iframe').first().attr('src')?.trim() ||
      '';

    // Ambil semua pilihan mirror server streaming (360p, 480p, 720p, dst.)
    const mirrors: MirrorGroup[] = [];
    $('.mirrorstream ul').each((_, ul) => {
      const className = $(ul).attr('class') || '';
      const quality = className.replace(/^m/, '').trim() || 'unknown';
      const servers: MirrorServer[] = [];

      $(ul)
        .find('li a')
        .each((_, a) => {
          const name = $(a).text().trim();
          const data_content = $(a).attr('data-content')?.trim() || '';
          if (name && data_content) {
            servers.push({
              name,
              data_content,
              decoded_payload: decodeMirrorPayload(data_content),
            });
          }
        });

      if (servers.length > 0) {
        mirrors.push({ quality, servers });
      }
    });

    // Navigasi episode (Prev, All Episodes, Next)
    const navigation: {
      prev_slug: string | null;
      prev_url: string | null;
      next_slug: string | null;
      next_url: string | null;
      anime_slug: string | null;
      anime_url: string | null;
    } = {
      prev_slug: null,
      prev_url: null,
      next_slug: null,
      next_url: null,
      anime_slug: null,
      anime_url: null,
    };

    $('.flir a').each((_, el) => {
      const label = $(el).text().trim().toLowerCase();
      const href = $(el).attr('href')?.trim() || '';
      if (!href) return;

      if (label.includes('prev')) {
        navigation.prev_url = href;
        navigation.prev_slug = extractSlug(href);
      } else if (label.includes('next')) {
        navigation.next_url = href;
        navigation.next_slug = extractSlug(href);
      } else if (label.includes('see all') || href.includes('/anime/')) {
        navigation.anime_url = href;
        navigation.anime_slug = extractSlug(href);
      }
    });

    // Daftar link download per resolusi
    const downloads: DownloadQuality[] = [];
    $('.download ul li').each((_, el) => {
      const quality = $(el).find('strong').first().text().trim();
      const size = $(el).find('i').first().text().trim();
      const links: DownloadLink[] = [];

      $(el)
        .find('a')
        .each((_, a) => {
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
        default_stream_url,
        mirror_count: mirrors.reduce((acc, g) => acc + g.servers.length, 0),
        mirrors,
        navigation,
        download_count: downloads.length,
        downloads,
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