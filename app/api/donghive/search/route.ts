import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const BASE_URL = 'https://donghive.vip';
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

function getSlug(url: string): string {
  try {
    return new URL(url).pathname.replace(/^\/|\/$/g, '');
  } catch {
    return url.replace(/^\/|\/$/g, '');
  }
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim();
  if (!q) {
    return NextResponse.json(
      { success: false, error: 'Parameter ?q= wajib diisi' },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`${BASE_URL}/?s=${encodeURIComponent(q)}`, {
      headers: HEADERS,
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: `Gagal mencari di Donghive: HTTP ${res.status}` },
        { status: res.status }
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const results: Record<string, unknown>[] = [];
    $('.listupd article.bs').each((_, el) => {
      const $el = $(el);
      const link = $el.find('a').first();
      const itemUrl = link.attr('href') || '';
      results.push({
        title: link.attr('title') || $el.find('.tt h2').text().trim(),
        seriesTitle: $el.find('.tt h2').text().trim(),
        episode: $el.find('.bt .epx').text().trim(),
        type: $el.find('.typez').text().trim(),
        status: $el.find('.status').text().trim(),
        sub: $el.find('.bt .sb').text().trim(),
        url: itemUrl,
        slug: getSlug(itemUrl),
        thumbnail: $el.find('img').attr('src') || '',
        isHot: $el.find('.hotbadge').length > 0,
      });
    });

    return NextResponse.json({
      success: true,
      source: 'donghive.vip',
      query: q,
      total: results.length,
      data: results,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}