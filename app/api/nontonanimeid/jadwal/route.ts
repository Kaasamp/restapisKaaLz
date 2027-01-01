import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface ScheduleAnimeItem {
  title: string;
  slug: string;
  url: string;
  thumbnail: string;
  time: string;
  episode: string;
  rating: string;
}

interface DaySchedule {
  day: string;
  count: number;
  list: ScheduleAnimeItem[];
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

function extractCountdown(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  card: cheerio.Cheerio<any>,
  fullText: string
): string {
  const fromSelector = card
    .find(
      '.time, .jam, .schedule-time, .release-time, .countdown, .ka-countdown, .episode-time, .as-season, [data-countdown], [data-time], [data-release]'
    )
    .first();

  if (fromSelector.length > 0) {
    const text = fromSelector.text().replace(/\s+/g, ' ').trim();
    if (text) return text;

    const attrVal =
      fromSelector.attr('data-countdown') ||
      fromSelector.attr('data-time') ||
      fromSelector.attr('data-release') ||
      '';
    if (attrVal) return attrVal.trim();
  }

  const match = fullText.match(
    /(\d+\s*hari\s*)?(\d+\s*jam\s*)?(\d+\s*menit\s*)?lagi|\d{1,2}[:.]\d{2}\s*(WIB|WITA|WIT)?/i
  );
  return match ? match[0].trim() : '';
}

function extractEpisode(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  card: cheerio.Cheerio<any>,
  fullText: string
): string {
  const fromSelector = card
    .find(
      '.episodes, .episode, .ep, .types.episodes, .current-ep, .ep-num, .ka-ep'
    )
    .first()
    .text()
    .replace(/\s+/g, ' ')
    .replace(/[•·|]+$/g, '')
    .trim();

  if (fromSelector) return fromSelector;

  const match = fullText.match(/(?:Episode|Eps?|Ep\.)\s*\d+/i);
  return match ? match[0].replace(/\s+/g, ' ').trim() : '';
}

export async function GET() {
  try {
    const { res, domain } = await fetchWithFallback('/jadwal-rilis/');
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const schedule: DaySchedule[] = [];
    const days = [
      'Senin',
      'Selasa',
      'Rabu',
      'Kamis',
      'Jumat',
      'Sabtu',
      'Minggu',
      'Random',
    ];

    // Strategi 1: Parsing berdasarkan section/heading hari
    $(
      '#main-content .result_series, #main-content .jadwal-hari, #main-content .schedule-day, #main-content .tab-pane, .result_series'
    ).each((_, section) => {
      const sec = $(section);
      const headingText = sec
        .find('h2, h3, h4, .day-title, .releases')
        .first()
        .text()
        .trim();

      const matchedDay =
        days.find((d) => headingText.toLowerCase().includes(d.toLowerCase())) ||
        headingText ||
        'Lainnya';

      const list: ScheduleAnimeItem[] = [];
      const seen = new Set<string>();

      sec
        .find(
          'a.as-anime-card, a.gacha-card, .animeseries a, article a, .list-anime a, li a'
        )
        .each((__, el) => {
          const link = $(el);
          const url = link.attr('href')?.trim() || '';
          if (!url || !url.includes('/anime/') || seen.has(url)) return;

          const card = link.closest(
            'a, article, li, .as-anime-card, .gacha-card, .animeseries'
          );
          const fullText = card.text();

          const title =
            card.find('.as-anime-title, .title, h2, h3').first().text().trim() ||
            link.find('img').first().attr('alt')?.trim() ||
            link.text().trim();

          const imgEl = card.find('img').first();
          const thumbnail =
            imgEl.attr('src')?.trim() ||
            imgEl.attr('data-src')?.trim() ||
            imgEl.attr('data-lazy-src')?.trim() ||
            '';

          const time = extractCountdown(card, fullText);
          const episode = extractEpisode(card, fullText);

          const rating = card
            .find('.as-rating, .skor-angka, .kotakscore, .rating')
            .first()
            .text()
            .replace(/[()⭐★]/g, '')
            .trim();

          if (title && url) {
            seen.add(url);
            list.push({
              title,
              slug: extractSlug(url),
              url,
              thumbnail,
              time,
              episode,
              rating,
            });
          }
        });

      if (list.length > 0) {
        schedule.push({
          day: matchedDay,
          count: list.length,
          list,
        });
      }
    });

    // Strategi 2: Fallback datar jika tidak terbagi per container hari
    if (schedule.length === 0) {
      const list: ScheduleAnimeItem[] = [];
      const seen = new Set<string>();

      $(
        '#main-content a.as-anime-card, #main-content a.gacha-card, #main-content .animeseries, #main-content a[href*="/anime/"]'
      ).each((_, el) => {
        const node = $(el);
        const url = (
          node.is('a') ? node.attr('href') : node.find('a').first().attr('href')
        )?.trim() || '';
        if (!url || !url.includes('/anime/') || seen.has(url)) return;

        const fullText = node.text();

        const title =
          node.find('.as-anime-title, .title, h2, h3').first().text().trim() ||
          node.find('img').first().attr('alt')?.trim() ||
          node.text().trim();

        const imgEl = node.find('img').first();
        const thumbnail =
          imgEl.attr('src')?.trim() ||
          imgEl.attr('data-src')?.trim() ||
          imgEl.attr('data-lazy-src')?.trim() ||
          '';

        const time = extractCountdown(node, fullText);
        const episode = extractEpisode(node, fullText);

        const rating = node
          .find('.as-rating, .skor-angka, .kotakscore')
          .first()
          .text()
          .replace(/[()⭐★]/g, '')
          .trim();

        if (title && url) {
          seen.add(url);
          list.push({
            title,
            slug: extractSlug(url),
            url,
            thumbnail,
            time,
            episode,
            rating,
          });
        }
      });

      if (list.length > 0) {
        schedule.push({
          day: 'Semua',
          count: list.length,
          list,
        });
      }
    }

    const total_anime = schedule.reduce((acc, item) => acc + item.count, 0);

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
        total_days: schedule.length,
        total_anime,
        schedule,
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