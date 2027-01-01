import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

interface ScheduleAnimeItem {
  title: string;
  slug: string;
  url: string;
}

interface ScheduleDayGroup {
  day: string;
  count: number;
  anime: ScheduleAnimeItem[];
}

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function fetchWithFallback(path: string) {
  let lastStatus = 500;
  let lastError = 'Semua domain tidak dapat diakses.';

  for (const domain of DOMAINS) {
    try {
      const res = await fetch(`${domain}${path}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        next: { revalidate: 600 },
      });

      if (res.ok) {
        return { res, domain };
      }
      lastStatus = res.status;
      lastError = res.statusText || `HTTP ${res.status}`;
    } catch (err) {
      lastError = String(err);
    }
  }

  throw { status: lastStatus, message: lastError };
}

export async function GET(req: NextRequest) {
  const filterDay = req.nextUrl.searchParams.get('day')?.trim().toLowerCase() || '';

  try {
    const { res, domain } = await fetchWithFallback('/jadwal-rilis/');
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const schedule: ScheduleDayGroup[] = [];
    let totalAnime = 0;

    $('.kglist321').each((_, el) => {
      const day = $(el).find('h2').first().text().trim();

      if (filterDay && day.toLowerCase() !== filterDay) {
        return;
      }

      const anime: ScheduleAnimeItem[] = [];

      $(el)
        .find('ul li a')
        .each((_, linkEl) => {
          const title = $(linkEl).text().trim();
          const url = $(linkEl).attr('href')?.trim() || '';
          const cleanPath = url.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '');
          const slug = cleanPath.split('/').filter(Boolean).pop() || '';

          if (title && url) {
            anime.push({ title, slug, url });
          }
        });

      if (day && anime.length > 0) {
        totalAnime += anime.length;
        schedule.push({
          day,
          count: anime.length,
          anime,
        });
      }
    });

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message:
        schedule.length === 0
          ? 'Data kosong. Jika struktur HTML berbeda, cek selector .kglist321 di halaman jadwal-rilis.'
          : '',
      ok: true,
      data: {
        total_days: schedule.length,
        total_anime: totalAnime,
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
        source: 'otakudesu',
      },
      statusCode
    );
  }
}