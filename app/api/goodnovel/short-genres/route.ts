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

function findShortGenres(browse?: Record<string, unknown>): unknown[] {
  if (!browse) return [];

  // 1. Cek nama key yang paling umum untuk genre short stories di GoodNovel
  const directKeys = [
    'shortTypeList',
    'shortGenreList',
    'shortCategoryList',
    'typeList',
    'genreList',
    'categoryList',
  ];

  for (const key of directKeys) {
    if (Array.isArray(browse[key]) && (browse[key] as unknown[]).length > 0) {
      return browse[key] as unknown[];
    }
  }

  // 2. Fallback: cari array di dalam Browse yang memuat "Vampire" atau "Mythology" atau "Male POV"
  for (const value of Object.values(browse)) {
    if (!Array.isArray(value) || value.length < 5) continue;
    const hasMatch = value.some((item) => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as Record<string, unknown>;
      const label = String(obj.desc || obj.name || obj.genreName || obj.categoryName || '').toLowerCase();
      return label === 'vampire' || label === 'mythology' || label === 'male pov';
    });
    if (hasMatch) return value;
  }

  return [];
}

export async function GET() {
  try {
    const targetUrl = `${BASE_URL}/stories/short-novels`;
    const res = await fetch(targetUrl, {
      headers: HEADERS,
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: res.status,
          statusMessage: res.statusText || 'Error',
          message: `Gagal mengambil daftar genre short stories: HTTP ${res.status}`,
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
      const browse = state.Browse as Record<string, unknown> | undefined;
      const rawList = findShortGenres(browse);

      genres = rawList
        .map((item) => {
          const t = item as Record<string, unknown>;
          const name = String(t.desc || t.genreName || t.categoryName || t.name || '').trim();
          const id = String(t.id ?? t.value ?? t.genreId ?? t.categoryId ?? toSlug(name));
          const slug = String(t.seoUrl || t.slug || toSlug(name)).replace(/^\/|\/$/g, '');

          if (!name) return null;

          return {
            id,
            name,
            slug,
            url: `${BASE_URL}/stories/short-novels?genre=${encodeURIComponent(slug)}`,
          };
        })
        .filter((item): item is GenreItem => item !== null);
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
        mode: 'short-genres',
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