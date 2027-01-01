import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://www.goodnovel.com';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

interface PlotTagItem {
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

function findShortPlotList(browse?: Record<string, unknown>): unknown[] {
  if (!browse) return [];

  // 1. Cek key yang paling umum untuk Plot & Setting di GoodNovel
  const directKeys = [
    'shortTagsPlot',
    'shortTagsPlotSetting',
    'shortTagsSetting',
    'tagsPlot',
    'tagsPlotSetting',
    'tagsPlotAndSetting',
    'tagsSetting',
  ];

  for (const key of directKeys) {
    if (Array.isArray(browse[key]) && (browse[key] as unknown[]).length > 0) {
      return browse[key] as unknown[];
    }
  }

  // 2. Fallback: cari array di dalam Browse yang memuat "Time Travel", "Beloved by All", atau "Parallel World"
  for (const value of Object.values(browse)) {
    if (!Array.isArray(value) || value.length < 5) continue;
    const hasMatch = value.some((item) => {
      if (!item || typeof item !== 'object') return false;
      const desc = String((item as Record<string, unknown>).desc || '').toLowerCase();
      return (
        desc === 'time travel' ||
        desc === 'beloved by all' ||
        desc === 'parallel world'
      );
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
          message: `Gagal mengambil daftar plot short stories: HTTP ${res.status}`,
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

    const browse = state.Browse as Record<string, unknown> | undefined;
    const rawList = findShortPlotList(browse);

    const plots: PlotTagItem[] = rawList
      .map((item) => {
        const t = item as Record<string, unknown>;
        const name = String(t.desc || t.name || t.label || '').trim();
        const id = String(t.id ?? t.value ?? t.tagId ?? toSlug(name));
        const slug = String(t.seoUrl || t.slug || toSlug(name)).replace(/^\/|\/$/g, '');

        if (!name) return null;

        return {
          id,
          name,
          slug,
          url: `${BASE_URL}/stories/short-novels?tag=${encodeURIComponent(slug)}`,
        };
      })
      .filter((item): item is PlotTagItem => item !== null);

    return jsonPretty({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        mode: 'short-plot',
        totalPlots: plots.length,
        plots,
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