import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface StreamServer {
  name: string;
  post_id: string;
  type: string;
  nume: string;
  is_fast: boolean;
  embed_url: string;
  embed_html: string;
}

interface DownloadLink {
  format: string;
  links: { host: string; url: string }[];
}

interface RelatedAnime {
  title: string;
  slug: string;
  url: string;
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
  let lastError = 'Semua domain NontonAnimeID tidak dapat diakses.';

  for (const domain of DOMAINS) {
    try {
      const res = await fetch(`${domain}${path}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${domain}/`,
        },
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

function extractAjaxConfig($: cheerio.CheerioAPI): {
  url: string;
  nonce: string;
} | null {
  const src = $('#ajax_video-js-extra').attr('src') || '';
  const match = src.match(/^data:text\/javascript;base64,(.+)$/);
  if (!match) return null;

  try {
    const decoded = Buffer.from(match[1], 'base64').toString('utf8');
    const jsonMatch = decoded.match(/var\s+kotakajax\s*=\s*(\{[\s\S]*?\});?/);
    if (!jsonMatch) return null;

    const cfg = JSON.parse(jsonMatch[1]) as { url?: string; nonce?: string };
    return {
      url: cfg.url || '/wp-admin/admin-ajax.php',
      nonce: cfg.nonce || '',
    };
  } catch {
    return null;
  }
}

async function resolveStreamEmbed(
  domain: string,
  referer: string,
  ajaxUrl: string,
  nonce: string,
  server: { post_id: string; type: string; nume: string }
): Promise<{ embed_url: string; embed_html: string }> {
  try {
    const endpoint = ajaxUrl.startsWith('http')
      ? ajaxUrl
      : `${domain}${ajaxUrl.startsWith('/') ? '' : '/'}${ajaxUrl}`;

    const body = new URLSearchParams({
      action: 'player_ajax',
      nonce,
      serverName: server.type,
      nume: server.nume,
      post: server.post_id,
    });

    const res = await fetch(endpoint, {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Referer: referer,
      },
      body: body.toString(),
    });

    if (!res.ok) return { embed_url: '', embed_html: '' };

    const html = await res.text();
    const $$ = cheerio.load(html);
    const embed_url =
      $$('iframe').first().attr('src')?.trim() ||
      $$('iframe').first().attr('data-src')?.trim() ||
      '';

    return {
      embed_url,
      embed_html: html.trim(),
    };
  } catch {
    return { embed_url: '', embed_html: '' };
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();
  const resolveEmbed = req.nextUrl.searchParams.get('resolve') === '1';

  if (!cleanSlug) {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter episode slug wajib diisi.',
        ok: false,
        data: null,
        source: 'nontonanimeid',
      },
      400
    );
  }

  const path = `/${encodeURIComponent(cleanSlug)}/`;

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');
    const pageUrl = `${domain}${path}`;

    const title =
      $('h1.entry-title').first().text().replace(/\s+/g, ' ').trim() ||
      cleanSlug;

    const thumbnail =
      $('meta[property="og:image"]').attr('content')?.trim() ||
      $('.ksb-dl-thumb img').first().attr('src')?.trim() ||
      '';

    const release_date =
      $('header.entry-header time.updated').first().text().trim() || '';

    const episode_badge =
      $('#pembed .types.episodes').first().text().replace(/\s+/g, ' ').trim() ||
      '';

    // Navigasi Prev / All Episode / Next
    const prev_url =
      $('#navigation-episode a:contains("Prev")').first().attr('href')?.trim() ||
      '';
    const next_url =
      $('#navigation-episode a:contains("Next")').first().attr('href')?.trim() ||
      '';
    const anime_url =
      $('#navigation-episode .nvsc a[href*="/anime/"]')
        .first()
        .attr('href')
        ?.trim() ||
      $('.breadcrumbs a[href*="/anime/"]')
        .filter((_, el) => {
          const href = $(el).attr('href') || '';
          return href.includes('/anime/') && !href.endsWith('/anime/');
        })
        .first()
        .attr('href')
        ?.trim() ||
      '';

    // Server Streaming dari ul.tabs1.player li.kotak_player_option
    const ajaxConfig = extractAjaxConfig($);
    const rawServers: StreamServer[] = [];

    $('ul.tabs1.player li.kotak_player_option').each((_, el) => {
      const li = $(el);
      const name = li.text().replace(/\s+/g, ' ').trim();
      const post_id = li.attr('data-post')?.trim() || '';
      const type = li.attr('data-type')?.trim() || '';
      const nume = li.attr('data-nume')?.trim() || '';
      const is_fast = li.attr('data-ka-fast') === '1';

      if (name && post_id && type && nume) {
        rawServers.push({
          name,
          post_id,
          type,
          nume,
          is_fast,
          embed_url: '',
          embed_html: '',
        });
      }
    });

    // Opsional: tambahkan ?resolve=1 untuk mencoba fetch iframe dari admin-ajax.php
    let streams = rawServers;
    if (resolveEmbed && ajaxConfig && rawServers.length > 0) {
      streams = await Promise.all(
        rawServers.map(async (srv) => {
          const resolved = await resolveStreamEmbed(
            domain,
            pageUrl,
            ajaxConfig.url,
            ajaxConfig.nonce,
            srv
          );
          return {
            ...srv,
            embed_url: resolved.embed_url,
            embed_html: resolved.embed_html,
          };
        })
      );
    }

    // Download Links dari #download_area .ksb-dl-rows .listlink
    const downloads: DownloadLink[] = [];
    $('#download_area .ksb-dl-rows .listlink').each((_, el) => {
      const row = $(el);
      const format = row.children('span').first().text().trim() || 'Unknown';
      const links: { host: string; url: string }[] = [];

      row.find('.ksb-dl-links a[href]').each((__, a) => {
        const host = $(a).text().trim();
        const url = $(a).attr('href')?.trim() || '';
        if (host && url) {
          links.push({ host, url });
        }
      });

      if (links.length > 0) {
        downloads.push({ format, links });
      }
    });

    // Info seri dari #series-info
    const status_series =
      $('#series-info .ksb-ep-info-status').first().text().trim() || '';

    const info: Record<string, string> = {};
    $('#series-info .ksb-ep-spec-item').each((_, el) => {
      const key = $(el)
        .find('.ksb-ep-spec-label')
        .text()
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_');
      const val = $(el)
        .find('.ksb-ep-spec-val')
        .text()
        .replace(/\s+/g, ' ')
        .trim();
      if (key && val) info[key] = val;
    });

    const genres: string[] = [];
    $('#series-info .ksb-ep-genres a').each((_, el) => {
      const g = $(el).text().trim();
      if (g) genres.push(g);
    });

    // Rekomendasi anime terkait
    const related: RelatedAnime[] = [];
    $('#recommended-series .related-series-grid article.animeseries').each(
      (_, el) => {
        const card = $(el);
        const a = card.find('a').first();
        const url = a.attr('href')?.trim() || '';
        const relTitle =
          card.find('.title').first().text().trim() ||
          a.attr('title')?.trim() ||
          '';
        const thumb = card.find('img').first().attr('src')?.trim() || '';

        if (relTitle && url) {
          related.push({
            title: relTitle,
            slug: extractSlug(url),
            url,
            thumbnail: thumb,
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
        title,
        slug: cleanSlug,
        url: pageUrl,
        thumbnail,
        release_date,
        episode_badge,
        status_series,
        navigation: {
          anime_slug: anime_url ? extractSlug(anime_url) : '',
          anime_url,
          prev_slug: prev_url ? extractSlug(prev_url) : '',
          prev_url,
          next_slug: next_url ? extractSlug(next_url) : '',
          next_url,
        },
        genres,
        info,
        ajax: ajaxConfig,
        stream_count: streams.length,
        streams,
        download_count: downloads.length,
        downloads,
        related,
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