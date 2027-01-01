
import { NextRequest, NextResponse } from "next/server";

const BASE_URL = "https://webdracin.com";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
};

function response(
  data: Record<string, unknown>,
  statusCode = 200,
  message = ""
) {
  return new NextResponse(
    JSON.stringify({
      status: statusCode === 200 ? "success" : "error",
      creator: "KaaLz",
      statusCode,
      statusMessage: statusCode === 200 ? "OK" : "ERROR",
      message,
      ok: statusCode === 200,
      data,
    }, null, 2),
    {
      status: statusCode,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractPayload(html: string) {
  const regex = /self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g;
  let payload = "";
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    try {
      payload += JSON.parse(match[1]);
    } catch {
      // Lewati payload tidak valid
    }
  }

  return payload;
}

function absoluteUrl(url: string) {
  if (!url) return "";
  try {
    return new URL(url, BASE_URL).href;
  } catch {
    return url;
  }
}

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug");

    if (!slug) {
      return response({}, 400, "Parameter slug wajib diisi.");
    }

    const url = `${BASE_URL}/drama/${encodeURIComponent(slug)}`;

    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    if (!res.ok) {
      return response(
        { slug, source_url: url },
        502,
        `WebDracin merespons HTTP ${res.status}.`
      );
    }

    const html = await res.text();
    const payload = extractPayload(html);

    const titleMatch =
      html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) ||
      html.match(/<title>([^<]+)<\/title>/i);

    const descMatch =
      html.match(/<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]+content=["']([^"']+)/i);

    const imageMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i);

    const title = titleMatch
      ? decodeHtml(titleMatch[1].replace(/\s*[-—|]\s*WebDracin.*$/i, "").trim())
      : slug;

    const synopsis = descMatch
      ? decodeHtml(descMatch[1].trim())
      : "";

    const cover = imageMatch
      ? absoluteUrl(imageMatch[1].trim())
      : "";

    const countMatch =
      payload.match(/(\d+)\s+episode/i) ||
      html.match(/(\d+)\s+episode/i);

    const episodesCount = countMatch
      ? Number(countMatch[1])
      : 0;

    const watchMatch = payload.match(/"href":"(\/watch\/[^"]+)"/);

    const watchUrl = watchMatch
      ? absoluteUrl(watchMatch[1])
      : null;

    const episodes = Array.from(
      { length: episodesCount },
      (_, index) => ({
        number: index + 1,
        title: `EP ${index + 1}`,
        url: `/api/drama/watch?slug=${encodeURIComponent(slug)}&ep=${index + 1}`,
        source_url: `${BASE_URL}/watch/${encodeURIComponent(slug)}?ep=${index + 1}`,
      })
    );

    return response({
      source: "WebDracin",
      category: "Melolo",
      slug,
      title,
      cover,
      synopsis,
      episodes_count: episodesCount,
      watch_url: watchUrl,
      episodes,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz Drama Detail]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan."
    );
  }
}
