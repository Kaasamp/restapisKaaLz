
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

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const slug = params.get("slug");
    const ep = Number(params.get("ep") || 1);

    if (!slug) {
      return response({}, 400, "Parameter slug wajib diisi.");
    }

    if (!Number.isInteger(ep) || ep < 1) {
      return response({}, 400, "Nomor episode tidak valid.");
    }

    const sourceUrl =
      `${BASE_URL}/watch/${encodeURIComponent(slug)}?ep=${ep}`;

    let title = slug;

    try {
      const htmlRes = await fetch(sourceUrl, {
        headers: HEADERS,
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });

      if (htmlRes.ok) {
        const html = await htmlRes.text();

        const titleMatch =
          html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i) ||
          html.match(/<title>([^<]+)<\/title>/i);

        if (titleMatch) {
          title = decodeHtml(
            titleMatch[1].replace(/\s*[-—|]\s*WebDracin.*$/i, "").trim()
          );
        }
      }
    } catch {
      // Gunakan slug sebagai judul jika halaman gagal
    }

    const idMatch = slug.match(/-([a-z0-9]+)-([a-zA-Z0-9]+)$/);
    const dramaId = idMatch
      ? `${idMatch[1]}:${idMatch[2]}`
      : slug;

    const apiUrl =
      `${BASE_URL}/api/episode?id=${encodeURIComponent(dramaId)}&ep=${ep}`;

    const apiRes = await fetch(apiUrl, {
      headers: {
        ...HEADERS,
        Referer: sourceUrl,
      },
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    if (!apiRes.ok) {
      return response(
        {
          slug,
          ep,
          title,
          source_url: sourceUrl,
          api_url: apiUrl,
        },
        502,
        `API episode merespons HTTP ${apiRes.status}.`
      );
    }

    const json = await apiRes.json();

    const videoUrl =
      typeof json.videoUrl === "string" && json.videoUrl.length > 0
        ? json.videoUrl
        : null;

    return response({
      source: "WebDracin",
      category: "Melolo",
      slug,
      ep,
      title,
      video_url: videoUrl,
      source_url: sourceUrl,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz Drama Watch]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan."
    );
  }
}
