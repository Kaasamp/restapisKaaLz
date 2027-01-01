import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.NONTONANIMEID_BASE_URL || 'https://s13.nontonanimeid.boats',
  'https://nontonanimeid.boats',
  'https://nontonanimeid.com',
];

interface GenreItem {
  name: string;
  slug: string;
  url: string;
  count: number | null;
  ongoing: number;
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
        next: { revalidate: 3600 },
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

export async function GET() {
  try {
    const { res, domain } = await fetchWithFallback('/genres/');
    const html = await res.text();
    const $ = cheerio.load(html);
    const source = domain.replace(/^https?:\/\//, '');

    const list: GenreItem[] = [];
    const seen = new Set<string>();

    $('#main-content a[href*="/genres/"]').each((_, el) => {
      const a = $(el);
      const href = a.attr('href')?.trim() || '';
      if (!href) return;

      let pathname = '';
      try {
        pathname = new URL(href, domain).pathname;
      } catch {
        pathname = href;
      }

      const cleanPath = pathname.replace(/\/+$/, '');
      if (cleanPath === '/genres' || !cleanPath.startsWith('/genres/')) return;

      const slug = cleanPath.replace(/^\/genres\//, '').split('/')[0] || '';
      if (!slug || seen.has(slug)) return;

      const rawText = a.text().replace(/\s+/g, ' ').trim();

      const totalMatch = rawText.match(/Total\s+(\d+)\s+Series/i);
      const ongoingMatch = rawText.match(/(\d+)\s+Sedang\s+Tayang/i);

      const count = totalMatch ? Number(totalMatch[1]) : null;
      const ongoing = ongoingMatch ? Number(ongoingMatch[1]) : 0;

      const name =
        rawText
          .replace(/\s*Total\s+\d+\s+Series.*$/i, '')
          .replace(/\s*\(\d+\)\s*$/, '')
          .trim() || slug;

      const fullUrl = href.startsWith('http') ? href : `${domain}${cleanPath}/`;

      seen.add(slug);
      list.push({
        name,
        slug,
        url: fullUrl,
        count,
        ongoing,
      });
    });

    return prettyJson({
      status: 'success',
      creator: 'KaaLz',
      statusCode: 200,
      statusMessage: 'OK',
      message: '',
      ok: true,
      data: {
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