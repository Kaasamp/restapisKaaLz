import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://www.goodnovel.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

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

function findChapterContent(
  node: unknown,
  targetChapterId: string
): Record<string, unknown> | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findChapterContent(item, targetChapterId);
      if (found) return found;
    }
    return null;
  }

  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    const idMatches =
      !targetChapterId ||
      String(obj.chapterId || obj.id || '') === targetChapterId;

    if (
      idMatches &&
      (obj.chapterName || obj.title) &&
      (obj.content || obj.chapterContent || obj.paragraphs)
    ) {
      return obj;
    }

    for (const value of Object.values(obj)) {
      const found = findChapterContent(value, targetChapterId);
      if (found) return found;
    }
  }

  return null;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string; chapter: string }> }
) {
  const { slug, chapter } = await context.params;
  const cleanSlug = decodeURIComponent(slug || '').trim();
  const cleanChapter = decodeURIComponent(chapter || '').trim();
  const targetUrl = `${BASE_URL}/book/${cleanSlug}/${cleanChapter}`;

  // Ambil chapterId dari akhiran URL, misal: Chapter-0001_6248790 -> 6248790
  const chapterIdMatch = cleanChapter.match(/_(\d+)$/);
  const targetChapterId = chapterIdMatch ? chapterIdMatch[1] : '';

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
          message: `Gagal mengambil chapter: HTTP ${res.status}`,
          ok: false,
          data: null,
          source: 'www.goodnovel.com',
        },
        res.status
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const state = extractInitialState(html);

    let title = '';
    let content: string[] = [];
    let isLocked = false;
    let prevChapter = '';
    let nextChapter = '';

    if (state) {
      const chapterObj = findChapterContent(state, targetChapterId);
      if (chapterObj) {
        title = String(chapterObj.chapterName || chapterObj.title || '').trim();
        isLocked = Boolean(chapterObj.isLock ?? chapterObj.locked ?? false);

        const rawContent =
          chapterObj.content || chapterObj.chapterContent || chapterObj.paragraphs;

        if (Array.isArray(rawContent)) {
          content = rawContent
            .map((p) => String(p).replace(/<[^>]+>/g, '').trim())
            .filter(Boolean);
        } else if (typeof rawContent === 'string') {
          content = rawContent
            .split(/<\/p>|<br\s*\/?>|\n+/i)
            .map((p) => p.replace(/<[^>]+>/g, '').trim())
            .filter(Boolean);
        }

        if (chapterObj.prevChapterId || chapterObj.preChapterId) {
          prevChapter = String(
            chapterObj.prevChapterId || chapterObj.preChapterId
          );
        }
        if (chapterObj.nextChapterId) {
          nextChapter = String(chapterObj.nextChapterId);
        }
      }
    }

    // Fallback ke HTML jika isi teks tidak ada di __INITIAL_STATE__
    if (content.length === 0) {
      const paragraphs: string[] = [];
      $('.read-content p, .chapter-content p, article p').each((_, el) => {
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        if (text) paragraphs.push(text);
      });
      content = paragraphs;
    }

    if (!title) {
      title = $('h1').first().text().trim() || cleanChapter;
    }

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'read',
        slug: cleanSlug,
        chapterId: targetChapterId,
        title,
        isLocked,
        totalParagraphs: content.length,
        content,
        prevChapter,
        nextChapter,
        url: targetUrl,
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