import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface OngoingAnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  episode: string;
  current_episode: string;
  total_episode: string;
  rating: string;
  rarity: string;
  is_hot: boolean;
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
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          Referer: `${domain}/`,
        },
        next: { revalidate: 300 },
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

export async function GET(req: NextRequest) {
  const sort = (req.nextUrl.searchParams.get('sort') || 'date').trim();
  const allowedSorts = [
    'date',
    'rarity',
    'rarity5_only',
    'rarity4_only',
    'rarity3_only',
  ];
  const cleanSort = allowedSorts.includes(sort) ? sort : 'date';

  const path =
    cleanSort !== 'date'
      ? `/ongoing-list/?sort=${encodeURIComponent(cleanSort)}&mode=sort`
      : '/ongoing-list/';

  try {
    const { res, domain } = await fetchWithFallback(path);
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const seasonBox = $('.as-season-progress-box');
    const season = {
      name: seasonBox.find('.as-season-name').first().text().trim(),
      percentage: seasonBox.find('.as-season-percentage').first().text().trim(),
      days: seasonBox.find('.as-season-days').first().text().trim(),
    };

    const list: OngoingAnimeItem[] = [];
    const seenUrls = new Set<string>();

    $('.gacha-grid a.gacha-card, a.gacha-card').each((_, el) => {
      const card = $(el);
      const url = card.attr('href')?.trim() || '';
      if (!url || seenUrls.has(url)) return;

      const classAttr = card.attr('class') || '';
      const rarityMatch = classAttr.match(/rarity-(\d+)/);
      const rarity = rarityMatch ? rarityMatch[1] : '';

      const title =
        card.find('h2.title, .title').first().text().trim() ||
        card.find('img').first().attr('alt')?.trim() ||
        '';

      const imgEl = card.find('.image-area img, img').first();
      const thumbnail =
        imgEl.attr('src')?.trim() ||
        imgEl.attr('data-src')?.trim() ||
        imgEl.attr('data-lazy-src')?.trim() ||
        '';

      const current_episode = card.find('.current-ep').first().text().trim();
      const total_episode = card.find('.total-ep').first().text().trim();
      const episode = current_episode
        ? `Ep. ${current_episode}${total_episode ? ` / ${total_episode}` : ''}`
        : card.find('.episodes').first().text().replace(/\s+/g, ' ').trim();

      const rawScore = card.find('.skor-angka').first().text().trim();
      const rating = rawScore.replace(/[()]/g, '').trim();

      const is_hot = card.find('.hot-tag').length > 0;

      if (title && url) {
        seenUrls.add(url);
        list.push({
          title,
          slug: extractSlug(url),
          url,
          thumbnail,
          episode,
          current_episode,
          total_episode,
          rating,
          rarity,
          is_hot,
        });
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
        sort: cleanSort,
        season,
        count: list.length,
        list,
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