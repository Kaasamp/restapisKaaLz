import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://v1.anichin.space';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

function getSeriesSlug(input: string): string {
  return input
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/series\//, '')
    .replace(/^\/|\/$/g, '');
}

function getWatchSlug(href: string): string {
  return href
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/watch\//, '')
    .replace(/^\/|\/$/g, '');
}

function jsonPretty(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export async function GET(req: NextRequest) {
  const slugParam =
    req.nextUrl.searchParams.get('slug')?.trim() ||
    req.nextUrl.searchParams.get('id')?.trim() ||
    req.nextUrl.searchParams.get('url')?.trim() ||
    '';

  const slug = getSeriesSlug(slugParam);

  if (!slug) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter ?slug= wajib diisi (contoh: ?slug=ancient-war-soul)',
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      400
    );
  }

  try {
    const targetUrl = `${BASE_URL}/series/${slug}`;
    const res = await fetch(targetUrl, {
      headers: HEADERS,
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: res.status,
          statusMessage: res.statusText || 'Error',
          message: `Gagal mengambil detail series "${slug}": HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'v1.anichin.space',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const title =
      $('main h1').first().text().trim() ||
      $('meta[property="og:title"]').attr('content')?.split(' - ')[0]?.trim() ||
      '';

    const thumbnail =
      $('meta[property="og:image"]').attr('content')?.trim() ||
      $('main img').first().attr('src') ||
      '';

    const synopsis =
      $('main p').filter((_, el) => $(el).text().trim().length > 40).first().text().trim() ||
      $('meta[name="description"]').attr('content')?.trim() ||
      '';

    // Ambil metadata dari teks label di halaman detail (Status, Tipe, Studio, Season, dll.)
    const info: Record<string, string> = {};
    $('main div, main p, main li').each((_, el) => {
      const $el = $(el);
      if ($el.children().length > 2) return;
      const text = $el.text().replace(/\s+/g, ' ').trim();
      const match = text.match(/^(Status|Tipe|Type|Studio|Season|Musim|Released|Rilis|Durasi|Duration|Country|Negara|Rating|Skor|Score|Network|Producer|Produser)\s*:\s*(.+)$/i);
      if (match?.[1] && match?.[2]) {
        info[match[1].toLowerCase()] = match[2].trim();
      }
    });

    // Ambil daftar genre
    const genres: { name: string; slug: string }[] = [];
    const seenGenres = new Set<string>();
    $('main a[href*="genre="], main a[href^="/genres/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href') || '';
      const name = $el.text().trim();
      if (!name) return;

      let gSlug = '';
      if (href.includes('genre=')) {
        const m = href.match(/genre=([^&]+)/);
        gSlug = m?.[1] ? decodeURIComponent(m[1]) : '';
      } else {
        gSlug = href.replace(/^\/genres\//, '').replace(/^\/|\/$/g, '');
      }

      if (!gSlug || seenGenres.has(gSlug)) return;
      seenGenres.add(gSlug);
      genres.push({ name, slug: gSlug });
    });

    // Ambil daftar episode
    const episodes: {
      title: string;
      slug: string;
      url: string;
      episode: string;
    }[] = [];
    const seenEps = new Set<string>();

    $('main a[href^="/watch/"]').each((_, el) => {
      const $el = $(el);
      const href = $el.attr('href') || '';
      const epSlug = getWatchSlug(href);
      if (!epSlug || seenEps.has(epSlug)) return;
      seenEps.add(epSlug);

      const epTitle = $el.text().replace(/\s+/g, ' ').trim();
      const epNumMatch = epTitle.match(/(?:episode|ep)\s*(\d+(?:\.\d+)?)/i) || epSlug.match(/(?:episode|ep)-(\d+(?:\.\d+)?)/i);

      episodes.push({
        title: epTitle,
        slug: epSlug,
        url: href.startsWith('http') ? href : `${BASE_URL}${href}`,
        episode: epNumMatch?.[1] || '',
      });
    });

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'detail',
        title,
        slug,
        url: targetUrl,
        thumbnail,
        synopsis,
        status: info['status'] || '',
        type: info['tipe'] || info['type'] || '',
        studio: info['studio'] || '',
        season: info['season'] || info['musim'] || '',
        released: info['released'] || info['rilis'] || '',
        duration: info['durasi'] || info['duration'] || '',
        country: info['country'] || info['negara'] || '',
        rating: info['rating'] || info['skor'] || info['score'] || '',
        genres,
        totalEpisodes: episodes.length,
        episodes,
      },
      source: 'v1.anichin.space',
    });
  } catch (err) {
    return jsonPretty(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 500,
        statusMessage: 'Internal Server Error',
        message: err instanceof Error ? err.message : 'Unknown error',
        ok: false,
        data: null,
        source: 'v1.anichin.space',
      },
      500
    );
  }
}