import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface RawCatalogItem {
  title?: string;
  name?: string;
  title_en?: string;
  title_jp?: string;
  slug?: string;
  url?: string;
  link?: string;
  poster?: string;
  thumbnail?: string;
  image?: string;
  type?: string;
  score?: string | number;
  rating?: string | number;
  episodes?: string | number;
  ep?: string | number;
  year?: string | number;
  season?: string;
  synonyms?: string[] | string;
  alt_titles?: string[] | string;
}

interface SearchResultItem {
  title: string;
  title_en: string;
  title_jp: string;
  slug: string;
  url: string;
  thumbnail: string;
  type: string;
  rating: string;
  episodes: string;
  year: string;
  synonyms: string[];
}

// In-memory cache (10 menit) agar tidak kena batas 2MB cache Next.js
let catalogCache: {
  items: RawCatalogItem[];
  domain: string;
  source: string;
  expiresAt: number;
} | null = null;

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function getErrorDetail(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { message?: string; cause?: { message?: string; code?: string } };
    const causeMsg = e.cause?.code || e.cause?.message || '';
    return causeMsg ? `${e.message || 'Error'} (${causeMsg})` : e.message || String(err);
  }
  return String(err);
}

function toTextArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function extractSlug(url: string, fallback = '') {
  if (fallback) return fallback;
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return url.split('/').filter(Boolean).pop() || '';
  }
}

async function fetchCatalog() {
  if (catalogCache && Date.now() < catalogCache.expiresAt) {
    return catalogCache;
  }

  const paths = [
    '/wp-content/uploads/kotak-hub/catalog.json',
    '/wp-json/kotakanime/v1/hub-catalog',
  ];

  let lastError = 'Gagal mengambil katalog pencarian NontonAnimeID.';

  for (const domain of DOMAINS) {
    for (const path of paths) {
      try {
        const res = await fetch(`${domain}${path}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'application/json, text/plain, */*',
            Referer: `${domain}/`,
          },
        });

        if (res.ok) {
          const json = await res.json();
          const items: RawCatalogItem[] = Array.isArray(json)
            ? json
            : Array.isArray(json?.data)
              ? json.data
              : Array.isArray(json?.items)
                ? json.items
                : Array.isArray(json?.catalog)
                  ? json.catalog
                  : [];

          if (items.length > 0) {
            catalogCache = {
              items,
              domain,
              source: domain.replace(/^https?:\/\//, ''),
              expiresAt: Date.now() + 10 * 60 * 1000,
            };
            return catalogCache;
          }
        } else {
          lastError = `HTTP ${res.status} ${res.statusText}`;
        }
      } catch (err) {
        lastError = getErrorDetail(err);
      }
    }
  }

  throw new Error(lastError);
}

async function fetchHtmlSearch(query: string, limit: number) {
  let lastError = 'Gagal melakukan pencarian HTML.';

  for (const domain of DOMAINS) {
    try {
      const res = await fetch(`${domain}/?s=${encodeURIComponent(query)}`, {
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

      if (!res.ok) {
        lastError = `HTTP ${res.status} ${res.statusText}`;
        continue;
      }

      const html = await res.text();
      const $ = cheerio.load(html);
      const list: SearchResultItem[] = [];
      const seen = new Set<string>();

      $(
        '.as-anime-grid a.as-anime-card, a.as-anime-card, .gacha-grid a.gacha-card, .animeseries'
      ).each((_, el) => {
        if (list.length >= limit) return;
        const card = $(el);
        const url = (
          card.is('a') ? card.attr('href') : card.find('a').first().attr('href')
        )?.trim() || '';
        if (!url || seen.has(url)) return;

        const titleEl = card.find('.as-anime-title, .title, h2, h3').first();
        const title =
          titleEl.attr('data-title-default')?.trim() ||
          titleEl.text().trim() ||
          card.find('img').first().attr('alt')?.trim() ||
          '';

        const imgEl = card.find('img').first();
        const thumbnail =
          imgEl.attr('src')?.trim() ||
          imgEl.attr('data-src')?.trim() ||
          imgEl.attr('data-lazy-src')?.trim() ||
          '';

        const rating = card
          .find('.as-rating, .skor-angka, .kotakscore')
          .first()
          .text()
          .replace(/[()⭐★]/g, '')
          .trim();

        const type = card
          .find('.as-type')
          .first()
          .text()
          .replace(/📺/g, '')
          .trim();

        const season = card
          .find('.as-season')
          .first()
          .text()
          .replace(/📅/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        if (title && url) {
          seen.add(url);
          list.push({
            title,
            title_en: titleEl.attr('data-title-en')?.trim() || '',
            title_jp: titleEl.attr('data-title-jp')?.trim() || '',
            slug: extractSlug(url),
            url,
            thumbnail,
            type,
            rating,
            episodes: '',
            year: season,
            synonyms: [],
          });
        }
      });

      return {
        total: list.length,
        list,
        source: domain.replace(/^https?:\/\//, ''),
      };
    } catch (err) {
      lastError = getErrorDetail(err);
    }
  }

  throw new Error(lastError);
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  const limit = Math.min(
    50,
    Math.max(1, Number(req.nextUrl.searchParams.get('limit') || '10') || 10)
  );

  if (!q) {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter q wajib diisi. Contoh: ?q=black clover',
        ok: false,
        data: null,
        source: 'nontonanimeid',
      },
      400
    );
  }

  try {
    // 1. Coba dari catalog.json dulu
    const { items, domain, source } = await fetchCatalog();
    const keyword = q.toLowerCase();

    const matched = items.filter((item) => {
      const title = String(item.title || item.name || '').toLowerCase();
      const titleEn = String(item.title_en || '').toLowerCase();
      const titleJp = String(item.title_jp || '').toLowerCase();
      const synonyms = toTextArray(item.synonyms || item.alt_titles)
        .join(' ')
        .toLowerCase();

      return (
        title.includes(keyword) ||
        titleEn.includes(keyword) ||
        titleJp.includes(keyword) ||
        synonyms.includes(keyword)
      );
    });

    const list: SearchResultItem[] = matched.slice(0, limit).map((item) => {
      const rawUrl = String(item.url || item.link || '');
      const url = rawUrl.startsWith('http')
        ? rawUrl
        : rawUrl
          ? `${domain}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`
          : item.slug
            ? `${domain}/anime/${item.slug}/`
            : '';

      return {
        title: String(item.title || item.name || ''),
        title_en: String(item.title_en || ''),
        title_jp: String(item.title_jp || ''),
        slug: extractSlug(url, String(item.slug || '')),
        url,
        thumbnail: String(item.poster || item.thumbnail || item.image || ''),
        type: String(item.type || ''),
        rating: String(item.score ?? item.rating ?? ''),
        episodes: String(item.episodes ?? item.ep ?? ''),
        year: String(item.year ?? item.season ?? ''),
        synonyms: toTextArray(item.synonyms || item.alt_titles),
      };
    });

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        query: q,
        mode: 'catalog',
        total: matched.length,
        count: list.length,
        list,
      },
      source,
    });
  } catch (catalogErr) {
    // 2. Fallback ke scraping HTML /?s=...
    try {
      const htmlRes = await fetchHtmlSearch(q, limit);
      return prettyJson({
        status: 'success',
        creator: 'KaaLz',
        statusCode: 200,
        statusMessage: 'OK',
        message: '',
        ok: true,
        data: {
          query: q,
          mode: 'html_fallback',
          total: htmlRes.total,
          count: htmlRes.list.length,
          list: htmlRes.list,
        },
        source: htmlRes.source,
      });
    } catch (htmlErr) {
      return prettyJson(
        {
          status: 'error',
          creator: 'KaaLz',
          statusCode: 500,
          statusMessage: 'Error',
          message: `Catalog: ${getErrorDetail(catalogErr)} | HTML: ${getErrorDetail(htmlErr)}`,
          ok: false,
          data: null,
          source: 'nontonanimeid',
        },
        500
      );
    }
  }
}