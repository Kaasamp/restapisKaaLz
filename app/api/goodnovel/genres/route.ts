import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://www.goodnovel.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

interface GenreItem {
  id: string;
  name: string;
  slug: string;
  url: string;
}

function jsonPretty(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function extractInitialState(html: string): Record<string, unknown> | null {
  const $ = cheerio.load(html);
  let rawJson = '';

  $('script').each((_, el) => {
    const content = $(el).html() || '';
    const marker = 'window.__INITIAL_STATE__';
    const markerIdx = content.indexOf(marker);
    if (markerIdx === -1) return;

    const startIdx = content.indexOf('{', markerIdx);
    if (startIdx === -1) return;

    let depth = 0;
    let inString = false;
    let escape = false;
    let endIdx = -1;

    for (let i = startIdx; i < content.length; i++) {
      const ch = content[i];

      if (escape) {
        escape = false;
        continue;
      }

      if (ch === '\\') {
        escape = true;
        continue;
      }

      if (ch === '"') {
        inString = !inString;
        continue;
      }

      if (!inString) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            endIdx = i;
            break;
          }
        }
      }
    }

    if (endIdx !== -1) {
      rawJson = content.slice(startIdx, endIdx + 1);
      return false;
    }
  });

  if (!rawJson) return null;

  const cleaned = rawJson.replace(/\bundefined\b/g, 'null');
  return JSON.parse(cleaned);
}

function findGenresRecursive(
  node: unknown,
  found: Map<string, GenreItem> = new Map()
): Map<string, GenreItem> {
  if (Array.isArray(node)) {
    for (const item of node) {
      findGenresRecursive(item, found);
    }
    return found;
  }

  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;

    // Ciri khas objek genre/kategori di GoodNovel
    const name = obj.genreName || obj.categoryName;
    const id = obj.genreId || obj.categoryId || obj.id;

    if (name && typeof name === 'string' && name.trim().length > 0 && name.trim().length < 40) {
      const cleanName = name.trim();
      const slug = String(obj.seoUrl || obj.slug || toSlug(cleanName)).replace(/^\/|\/$/g, '');

      if (slug && !found.has(slug)) {
        found.set(slug, {
          id: id ? String(id) : slug,
          name: cleanName,
          slug,
          url: `${BASE_URL}/stories/${slug}`,
        });
      }
    }

    for (const value of Object.values(obj)) {
      findGenresRecursive(value, found);
    }
  }

  return found;
}

export async function GET() {
  try {
    const targetUrl = `${BASE_URL}/stories/novels`;
    const res = await fetch(targetUrl, {
      headers: HEADERS,
      next: { revalidate: 3600 }, // cache 1 jam karena daftar genre jarang berubah
    });

    if (!res.ok) {
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: res.status,
          statusMessage: res.statusText || 'Error',
          message: `Gagal mengambil daftar genre: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'www.goodnovel.com',
        },
        res.status
      );
    }

    const html = await res.text();
    const state = extractInitialState(html);

    let genres: GenreItem[] = [];

    if (state) {
      genres = Array.from(findGenresRecursive(state).values());
    }

    // Fallback ke parsing link HTML jika di __INITIAL_STATE__ kosong
    if (genres.length === 0) {
      const $ = cheerio.load(html);
      const seen = new Set<string>();

      $('a[href*="/stories/"]').each((_, el) => {
        const $el = $(el);
        const name = $el.text().replace(/\s+/g, ' ').trim();
        const href = $el.attr('href') || '';
        const slug = href.replace(/^https?:\/\/[^/]+/, '').replace(/^\/stories\//, '').replace(/^\/|\/$/g, '');

        if (!name || !slug || name.length > 35 || seen.has(slug)) return;
        seen.add(slug);

        genres.push({
          id: slug,
          name,
          slug,
          url: href.startsWith('http') ? href : `${BASE_URL}${href}`,
        });
      });
    }

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'genres',
        totalGenres: genres.length,
        genres,
      },
      source: 'www.goodnovel.com',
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
        source: 'www.goodnovel.com',
      },
      500
    );
  }
}