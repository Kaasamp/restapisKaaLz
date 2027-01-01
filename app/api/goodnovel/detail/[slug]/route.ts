import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://www.goodnovel.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

interface ChapterItem {
  chapterId: string;
  chapterName: string;
  order: number | string;
  isLock?: boolean | number;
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

function findBookDetail(
  node: unknown,
  targetBookId: string
): Record<string, unknown> | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findBookDetail(item, targetBookId);
      if (found) return found;
    }
    return null;
  }

  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (
      obj.bookId &&
      String(obj.bookId) === targetBookId &&
      (obj.bookName || obj.title) &&
      (obj.introduction || obj.synopsis || obj.chapterCount)
    ) {
      return obj;
    }

    for (const value of Object.values(obj)) {
      const found = findBookDetail(value, targetBookId);
      if (found) return found;
    }
  }

  return null;
}

function findChapters(
  node: unknown,
  bookSlug: string,
  found: Map<string, ChapterItem> = new Map()
): ChapterItem[] {
  if (Array.isArray(node)) {
    for (const item of node) {
      findChapters(item, bookSlug, found);
    }
    return Array.from(found.values());
  }

  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (obj.chapterId && (obj.chapterName || obj.title)) {
      const chapterId = String(obj.chapterId);
      if (!found.has(chapterId)) {
        found.set(chapterId, {
          chapterId,
          chapterName: String(obj.chapterName || obj.title || '').trim(),
          order: (obj.orderNum ?? obj.chapterOrder ?? obj.sequence ?? '') as
            | number
            | string,
          isLock: (obj.isLock ?? obj.locked ?? false) as boolean | number,
          url: `${BASE_URL}/book/${bookSlug}/${chapterId}`,
        });
      }
    }

    for (const value of Object.values(obj)) {
      findChapters(value, bookSlug, found);
    }
  }

  return Array.from(found.values());
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const cleanSlug = decodeURIComponent(slug || '').trim();
  const targetUrl = `${BASE_URL}/book/${cleanSlug}`;

  // Ambil bookId dari akhiran slug, misal: ..._31000654414
  const idMatch = cleanSlug.match(/_(\d+)$/);
  const targetBookId = idMatch ? idMatch[1] : '';

  try {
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
          message: `Gagal mengambil detail buku: HTTP ${res.status}`,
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

    const detail = targetBookId ? findBookDetail(state, targetBookId) : null;
    const chapters = findChapters(state, cleanSlug);

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'detail',
        bookId: detail ? String(detail.bookId) : targetBookId,
        title: detail ? String(detail.bookName || detail.title || '').trim() : '',
        author: detail ? String(detail.pseudonym || detail.author || '').trim() : '',
        rating: detail ? ((detail.ratings ?? detail.score ?? '') as string | number) : '',
        views: detail ? ((detail.viewCount ?? detail.views ?? '') as string | number) : '',
        status: detail ? String(detail.status || '') : '',
        genre: detail ? String(detail.genreName || detail.categoryName || '').trim() : '',
        tags: detail && Array.isArray(detail.newTagsNames || detail.labels)
          ? (detail.newTagsNames || detail.labels)
          : [],
        cover: detail ? String(detail.cover || '').trim() : '',
        chapterCount: detail
          ? ((detail.chapterCount ?? chapters.length) as number | string)
          : chapters.length,
        synopsis: detail
          ? String(detail.introduction || detail.synopsis || '')
              .replace(/\s+/g, ' ')
              .trim()
          : '',
        url: targetUrl,
        chapters,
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