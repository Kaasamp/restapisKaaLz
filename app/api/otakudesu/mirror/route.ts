import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

const DOMAINS = [
  process.env.OTAKUDESU_BASE_URL || 'https://otakudesu.host',
  'https://otakudesu.cloud',
  'https://otakudesu.best',
];

const NONCE_ACTION = 'aa1208d27f29ca340c92c66d1926f13f';
const EMBED_ACTION = '2a3505c93b0035d3f455df82bf976b84';

function prettyJson(body: unknown, status = 200) {
  return new NextResponse(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function fetchAjax(domain: string, body: URLSearchParams) {
  return fetch(`${domain}/wp-admin/admin-ajax.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'X-Requested-With': 'XMLHttpRequest',
      Referer: `${domain}/`,
    },
    body: body.toString(),
  });
}

export async function GET(req: NextRequest) {
  const dataContent = req.nextUrl.searchParams.get('data_content')?.trim() || '';

  if (!dataContent) {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Parameter ?data_content= wajib diisi.',
        ok: false,
        data: null,
        source: 'otakudesu',
      },
      400
    );
  }

  let payload: { id: number; i: number; q: string };
  try {
    const raw = Buffer.from(dataContent, 'base64').toString('utf-8');
    payload = JSON.parse(raw);
  } catch {
    return prettyJson(
      {
        status: 'error',
        creator: 'KaaLz',
        statusCode: 400,
        statusMessage: 'Bad Request',
        message: 'Format data_content tidak valid.',
        ok: false,
        data: null,
        source: 'otakudesu',
      },
      400
    );
  }

  for (const domain of DOMAINS) {
    try {
      // 1. Ambil nonce
      const nonceRes = await fetchAjax(
        domain,
        new URLSearchParams({ action: NONCE_ACTION })
      );
      if (!nonceRes.ok) continue;

      const nonceJson = (await nonceRes.json()) as { data?: string };
      const nonce = nonceJson.data || '';
      if (!nonce) continue;

      // 2. Ambil HTML iframe
      const embedRes = await fetchAjax(
        domain,
        new URLSearchParams({
          id: String(payload.id),
          i: String(payload.i),
          q: String(payload.q),
          nonce,
          action: EMBED_ACTION,
        })
      );
      if (!embedRes.ok) continue;

      const embedJson = (await embedRes.json()) as { data?: string };
      const decodedHtml = Buffer.from(embedJson.data || '', 'base64').toString(
        'utf-8'
      );
      const $ = cheerio.load(decodedHtml);
      const stream_url = $('iframe').first().attr('src')?.trim() || '';

      return prettyJson({
        status: 'success',
        creator: 'KaaLz',
        statusCode: 200,
        statusMessage: 'OK',
        message: '',
        ok: true,
        data: {
          payload,
          stream_url,
          raw_html: decodedHtml,
        },
        source: domain.replace(/^https?:\/\//, ''),
      });
    } catch {
      // Lanjut ke domain berikutnya
    }
  }

  return prettyJson(
    {
      status: 'error',
      creator: 'KaaLz',
      statusCode: 500,
      statusMessage: 'Error',
      message: 'Gagal mengambil URL iframe dari server mirror.',
      ok: false,
      data: null,
      source: 'otakudesu',
    },
    500
  );
}