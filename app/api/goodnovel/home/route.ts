import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://www.goodnovel.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

interface BookItem {
  bookId: string;
  title: string;
  author: string;
  rating: string | number;
  views: string | number;
  status: string;
  genre: string;
  cover: string;
  url: string;
  synopsis: string;
}

function jsonPretty(data: unknown, status = 200) {
  return new NextResponse(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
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

function normalizeBook(obj: Record<string, unknown>): BookItem | null {
  if (!obj.bookId || (!obj.bookName && !obj.title)) return null;

  const bookId = String(obj.bookId);
  const rawSynopsis = String(obj.introduction || obj.synopsis || '');
  const bookResource = obj.bookResourceUrl || obj.seoTitle || bookId;

  return {
    bookId,
    title: String(obj.bookName || obj.title || '').trim(),
    author: String(obj.pseudonym || obj.author || '').trim(),
    rating: (obj.ratings ?? obj.score ?? '') as string | number,
    views: (obj.viewCount ?? obj.views ?? '') as string | number,
    status: String(obj.status || ''),
    genre: String(obj.genreName || obj.categoryName || '').trim(),
    cover: String(obj.cover || '').trim(),
    url: `${BASE_URL}/book/${bookResource}`,
    synopsis: rawSynopsis.replace(/\s+/g, ' ').trim(),
  };
}

function findBooksRecursive(
  node: unknown,
  found: Map<string, BookItem> = new Map()
): Map<string, BookItem> {
  if (Array.isArray(node)) {
    for (const item of node) {
      findBooksRecursive(item, found);
    }
    return found;
  }

  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    const book = normalizeBook(obj);

    if (book && !found.has(book.bookId)) {
      found.set(book.bookId, book);
    }

    for (const value of Object.values(obj)) {
      findBooksRecursive(value, found);
    }
  }

  return found;
}

export async function GET(req: NextRequest) {
  const tab = (req.nextUrl.searchParams.get('tab') || 'all').toLowerCase().trim();

  try {
    const res = await fetch(BASE_URL, {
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
          message: `Gagal mengambil halaman GoodNovel: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'www.goodnovel.com',
        },
        res.status
      );
    }

    const html = await res.text();
    const state = extractInitialState(html);

    if (!state) {
      const $ = cheerio.load(html);
      return jsonPretty(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: 502,
          statusMessage: 'Bad Gateway',
          message:
            'window.__INITIAL_STATE__ tidak ditemukan. Kemungkinan terblokir proteksi bot atau struktur HTML berubah.',
          ok: false,
          data: {
            htmlLength: html.length,
            title: $('title').text().trim(),
          },
          source: 'www.goodnovel.com',
        },
        502
      );
    }

    // Jika tab tidak dispesifikkan, ambil semua buku di home
    let books = Array.from(findBooksRecursive(state).values());

    // Filter khusus jika user memanggil ?tab=completed / ?tab=top-rated / ?tab=bestsellers / ?tab=popular
    if (tab === 'completed') {
      books = books.filter((b) => /complete|finish|end|2/i.test(b.status));
    } else if (tab === 'top-rated' || tab === 'toprated') {
      books = [...books].sort(
        (a, b) => Number(b.rating || 0) - Number(a.rating || 0)
      );
    } else if (tab === 'popular' || tab === 'bestsellers') {
      books = [...books].sort(
        (a, b) => Number(b.views || 0) - Number(a.views || 0)
      );
    }

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'home',
        tab,
        totalBooks: books.length,
        books,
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